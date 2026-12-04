import "server-only";
import { connectToDatabase } from "@/lib/db/mongoose";
import Inquiry from "@/models/Inquiry";
import Booking from "@/models/Booking";
import JobReport from "@/models/JobReport";
import LedgerTransaction from "@/models/LedgerTransaction";
import { dayKeyRangeToUtc, BUSINESS_CURRENCY_CODE } from "@/lib/dates/business-time";
import { BOOKING_STATUS, LEDGER_TRANSACTION_TYPE } from "@/constants/statuses";

// Admin-only business report (spec 8.11/19). Each total uses the date basis
// documented in spec section 19: inquiries/bookings by createdAt or
// scheduledStartAt, job reports by workDate, billed/adjustments by ledger
// occurredAt, payments/refunds by occurredAt, outstanding is current (not
// period-scoped).
export async function getBusinessReport({ startDate, endDate, employeeId, bookingStatus, jobReportStatus } = {}) {
  await connectToDatabase();

  const range = startDate && endDate ? { $gte: startDate, $lte: endDate } : undefined;

  const inquiryQuery = {};
  if (range) inquiryQuery.createdAt = range;

  const bookingQuery = {};
  if (range) bookingQuery.createdAt = range;
  if (bookingStatus) bookingQuery.status = bookingStatus;

  const jobReportQuery = { status: jobReportStatus || "SUBMITTED" };
  if (employeeId) jobReportQuery.performedBy = employeeId;
  if (startDate && endDate) {
    jobReportQuery.workDate = {
      $gte: startDate.toISOString().slice(0, 10),
      $lte: endDate.toISOString().slice(0, 10),
    };
  }

  const ledgerQuery = range ? { occurredAt: range } : {};

  const [inquiries, bookings, jobReports, ledgerSumsByType, outstandingResult] = await Promise.all([
    Inquiry.find(inquiryQuery).select("status createdAt").lean(),
    Booking.find(bookingQuery).select("status createdAt").lean(),
    JobReport.find(jobReportQuery)
      .select("performedBy initialBilledAmountMinor currencyCode workDate")
      .populate("performedBy", "name")
      .lean(),
    // Groups the period's ledger rows by type and sums each group inside
    // the database, instead of pulling every row in the (possibly
    // unbounded, when no date range is given) period and filtering/summing
    // three separate times in app memory (PRODUCTION_READINESS_PLAN.md §1.2).
    LedgerTransaction.aggregate([
      { $match: ledgerQuery },
      { $group: { _id: "$type", total: { $sum: "$signedAmountMinor" } } },
    ]),
    // All-time outstanding is intentionally not period-scoped (spec §19) -
    // summed across the whole ledger inside the database rather than
    // pulling every row ever posted into app memory.
    LedgerTransaction.aggregate([
      { $group: { _id: null, total: { $sum: "$signedAmountMinor" } } },
    ]),
  ]);

  const convertedInquiries = inquiries.filter((inquiry) => inquiry.status === "CONVERTED").length;

  const bookingsByStatus = bookings.reduce((acc, booking) => {
    acc[booking.status] = (acc[booking.status] ?? 0) + 1;
    return acc;
  }, {});

  const jobReportsByEmployee = new Map();
  for (const report of jobReports) {
    const key = report.performedBy?._id?.toString() ?? "unknown";
    const name = report.performedBy?.name ?? "Unknown";
    const entry = jobReportsByEmployee.get(key) ?? { employeeId: key, employeeName: name, count: 0, billedMinor: 0 };
    entry.count += 1;
    entry.billedMinor += report.initialBilledAmountMinor ?? 0;
    jobReportsByEmployee.set(key, entry);
  }

  const totalByType = new Map(ledgerSumsByType.map((row) => [row._id, row.total]));
  const billedMinor =
    (totalByType.get(LEDGER_TRANSACTION_TYPE.CHARGE) ?? 0) + (totalByType.get(LEDGER_TRANSACTION_TYPE.ADJUSTMENT) ?? 0);
  const collectedMinor = -(totalByType.get(LEDGER_TRANSACTION_TYPE.PAYMENT) ?? 0);
  const refundedMinor = totalByType.get(LEDGER_TRANSACTION_TYPE.REFUND) ?? 0;
  const outstandingMinor = outstandingResult[0]?.total ?? 0;

  return {
    currencyCode: BUSINESS_CURRENCY_CODE,
    inquiries: {
      created: inquiries.length,
      converted: convertedInquiries,
    },
    bookings: {
      created: bookings.length,
      scheduled: bookingsByStatus[BOOKING_STATUS.SCHEDULED] ?? 0,
      confirmed: bookingsByStatus[BOOKING_STATUS.CONFIRMED] ?? 0,
      inProgress: bookingsByStatus[BOOKING_STATUS.IN_PROGRESS] ?? 0,
      completed: bookingsByStatus[BOOKING_STATUS.COMPLETED] ?? 0,
      cancelled: bookingsByStatus[BOOKING_STATUS.CANCELLED] ?? 0,
    },
    jobReportsByEmployee: Array.from(jobReportsByEmployee.values()).sort((a, b) => b.billedMinor - a.billedMinor),
    billedMinor,
    collectedMinor,
    refundedMinor,
    outstandingMinor,
  };
}
