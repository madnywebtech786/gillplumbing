import "server-only";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import JobReport from "@/models/JobReport";
import LedgerTransaction from "@/models/LedgerTransaction";
import { computeJobReportFinancials } from "@/server/queries/jobReports";
import { BUSINESS_CURRENCY_CODE } from "@/lib/dates/business-time";
import { JOB_REPORT_STATUS, LEDGER_TRANSACTION_TYPE } from "@/constants/statuses";

const SNAPSHOT_KEY_PREFIX = "snap_";

// Job reports with no linked Customer document (manual/unbooked jobs with
// no phone match) still need a stable grouping key so they appear as a row
// on the balance sheet. Encodes phone+name as a URL-safe key; decoded by
// decodeSnapshotKey to re-query the same group later.
function encodeSnapshotKey(phone, name) {
  const raw = `${phone ?? ""}|${name ?? ""}`;
  return SNAPSHOT_KEY_PREFIX + Buffer.from(raw, "utf8").toString("base64url");
}

function decodeSnapshotKey(key) {
  const raw = Buffer.from(key.slice(SNAPSHOT_KEY_PREFIX.length), "base64url").toString("utf8");
  const [phone, name] = raw.split("|");
  return { phone: phone || undefined, name: name || undefined };
}

// Database-side equivalent of groupKeyForReport (the old per-report JS
// helper this replaced), used only to group rows
// inside the pipeline - NOT the final customerKey the page/URL uses. A raw
// "phone|name" string is enough to group correctly; the real
// base64url-encoded key (identical to encodeSnapshotKey's output) is
// produced afterward in JS below, reusing the one real encoder instead of
// re-implementing base64url inside an aggregation expression. $toString on
// customerId already matches String(ObjectId), the shape
// decodeSnapshotKey/getCustomerDetailForActor's ObjectId branch expects.
const GROUP_KEY_EXPR = {
  $cond: [
    { $ifNull: ["$customerId", false] },
    { $toString: "$customerId" },
    { $concat: [{ $ifNull: ["$customerSnapshot.phone", ""] }, "|", { $ifNull: ["$customerSnapshot.name", ""] }] },
  ],
};

// Admin-only read (enforced by the calling page via requireAdmin(), matching
// the existing precedent in ledger/page.jsx and ledgerService's assertAdmin
// - there is no role-based filtering variance to express here).
//
// Aggregates every SUBMITTED job report's ledger activity, grouped by
// customer, and returns one row per customer who currently owes money
// (spec 6.6's customerBalance definition, applied across all of a
// customer's jobs instead of a single one). Drafts are excluded - they
// don't affect financial totals (spec 7.2).
//
// Runs as a $lookup + $group aggregation instead of pulling every submitted
// report and every linked ledger row into app memory (the previous
// implementation): the database does the per-customer summation and the
// zero-balance filter, so only rows for customers who currently owe money
// ever cross the network (PRODUCTION_READINESS_PLAN.md §1.3 option (a)).
export async function getCustomerBalanceSheetForActor() {
  await connectToDatabase();

  const rows = await JobReport.aggregate([
    { $match: { status: JOB_REPORT_STATUS.SUBMITTED } },
    { $sort: { createdAt: 1 } },
    {
      $lookup: {
        from: LedgerTransaction.collection.name,
        localField: "_id",
        foreignField: "jobReportId",
        as: "transactions",
      },
    },
    {
      $addFields: {
        reportOutstandingMinor: { $sum: "$transactions.signedAmountMinor" },
        reportBilledMinor: {
          $sum: {
            $map: {
              input: "$transactions",
              as: "tx",
              in: {
                $cond: [
                  { $in: ["$$tx.type", [LEDGER_TRANSACTION_TYPE.CHARGE, LEDGER_TRANSACTION_TYPE.ADJUSTMENT]] },
                  "$$tx.signedAmountMinor",
                  0,
                ],
              },
            },
          },
        },
      },
    },
    {
      $group: {
        _id: GROUP_KEY_EXPR,
        reportIds: { $push: "$_id" },
        jobCount: { $sum: 1 },
        totalOutstandingMinor: { $sum: "$reportOutstandingMinor" },
        totalBilledMinor: { $sum: "$reportBilledMinor" },
        // Reports are sorted oldest-first above, so $last keeps the most
        // recent snapshot as the representative display value for the row
        // (addresses can legitimately differ per job - spec 9.3) - same
        // "last write wins while iterating oldest-first" rule the previous
        // Map-based implementation used.
        customerId: { $last: "$customerId" },
        name: { $last: "$customerSnapshot.name" },
        phone: { $last: "$customerSnapshot.phone" },
        address: { $last: "$serviceAddressSnapshot" },
        currencyCode: { $last: "$currencyCode" },
      },
    },
    { $match: { totalOutstandingMinor: { $gt: 0 } } },
    { $sort: { totalOutstandingMinor: -1 } },
  ]);

  return rows.map((row) => ({
    // row.customerId (captured via $last above, not row._id) decides the
    // branch, matching groupKeyForReport's own "customerId present?" check -
    // the real snapshot key is produced here with the one real encoder
    // rather than re-deriving it from the pipeline's raw grouping string.
    customerKey: row.customerId ? row.customerId.toString() : encodeSnapshotKey(row.phone, row.name),
    customerId: row.customerId?.toString() ?? null,
    name: row.name ?? "Unknown customer",
    phone: row.phone ?? null,
    address: row.address ?? null,
    jobCount: row.jobCount,
    jobReportId: row.jobCount === 1 ? row.reportIds[0].toString() : null,
    totalBilledMinor: row.totalBilledMinor,
    totalOutstandingMinor: row.totalOutstandingMinor,
    currencyCode: row.currencyCode ?? BUSINESS_CURRENCY_CODE,
  }));
}

// Resolves every SUBMITTED job report belonging to the same customer group
// as customerKey, computed with the same grouping rule as the balance sheet
// above, so a row's "Edit" link always resolves back to the same jobs.
export async function getCustomerDetailForActor(customerKey) {
  await connectToDatabase();

  const query = customerKey.startsWith(SNAPSHOT_KEY_PREFIX)
    ? (() => {
        const { phone, name } = decodeSnapshotKey(customerKey);
        return { customerId: { $exists: false }, "customerSnapshot.phone": phone, "customerSnapshot.name": name };
      })()
    : mongoose.isValidObjectId(customerKey)
      ? { customerId: customerKey }
      : null;

  // A malformed customerKey (e.g. a hand-edited URL) matches neither shape -
  // return null like "not found" rather than letting Mongoose throw a
  // CastError, which would otherwise crash the page with a 500.
  if (query === null) {
    return null;
  }

  const reports = await JobReport.find({ ...query, status: JOB_REPORT_STATUS.SUBMITTED })
    .populate("performedBy", "name")
    .sort({ createdAt: -1 })
    .lean();

  if (reports.length === 0) {
    return null;
  }

  const allTransactions = await LedgerTransaction.find({
    jobReportId: { $in: reports.map((report) => report._id) },
  })
    .sort({ occurredAt: 1 })
    .populate("recordedBy", "name")
    .lean();

  const transactionsByReportId = new Map();
  for (const tx of allTransactions) {
    const reportKey = tx.jobReportId.toString();
    if (!transactionsByReportId.has(reportKey)) {
      transactionsByReportId.set(reportKey, []);
    }
    transactionsByReportId.get(reportKey).push(tx);
  }

  const jobs = reports.map((report) =>
    computeJobReportFinancials(report, transactionsByReportId.get(report._id.toString()) ?? [])
  );

  const totalBilledMinor = jobs.reduce((sum, job) => sum + job.billedMinor, 0);
  const totalCollectedMinor = jobs.reduce((sum, job) => sum + job.collectedMinor, 0);
  const totalOutstandingMinor = jobs.reduce((sum, job) => sum + job.balanceMinor, 0);

  // Combined, chronological transaction log across every job for this
  // customer - the same rows shown per-job above, merged and re-sorted, with
  // each row still carrying its own jobReportId/jobReportNumber for the
  // "Job" column on the detail page.
  const combinedLedger = jobs
    .flatMap((job) => job.ledger.map((tx) => ({ ...tx, jobReportId: job.id, jobReportNumber: job.jobReportNumber })))
    .sort((a, b) => new Date(a.occurredAt) - new Date(b.occurredAt));

  const representative = reports[0];

  return {
    customerKey,
    customerId: representative.customerId?.toString() ?? null,
    name: representative.customerSnapshot?.name ?? "Unknown customer",
    phone: representative.customerSnapshot?.phone ?? null,
    address: representative.serviceAddressSnapshot ?? null,
    currencyCode: representative.currencyCode ?? BUSINESS_CURRENCY_CODE,
    totalBilledMinor,
    totalCollectedMinor,
    totalOutstandingMinor,
    jobs,
    combinedLedger,
  };
}
