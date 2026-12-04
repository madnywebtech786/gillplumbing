import { describe, expect, it } from "vitest";
import { createAdminActor, createEmployeeActor } from "./helpers.js";
import { createAndSubmitJobReport } from "@/server/services/jobReportService";
import { recordRefund } from "@/server/services/ledgerService";
import { getCustomerBalanceSheetForActor, getCustomerDetailForActor } from "@/server/queries/customerBalances";
import JobReport from "@/models/JobReport";
import LedgerTransaction from "@/models/LedgerTransaction";
import { nextReferenceNumber } from "@/lib/numbering";
import { BUSINESS_CURRENCY_CODE } from "@/lib/dates/business-time";

// Covers the $lookup+$group aggregation rewrite of getCustomerBalanceSheetForActor
// (PRODUCTION_READINESS_PLAN.md §1.3 option (a)) against the grouping/display
// edge cases the previous in-memory Map implementation handled: customer-less
// manual jobs grouped by phone+name, multiple jobs for one customer summed
// together, distinct customers never mixing sums, and the zero-balance
// exclusion. This function had no test coverage before this rewrite.
describe("getCustomerBalanceSheetForActor (balance sheet aggregation)", () => {
  it("sums multiple jobs for the same customer into one row and excludes a fully-paid customer", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    const owingPhone = "555-3101";
    const job1 = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Priya Owes",
        customerPhone: owingPhone,
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-11-20",
        workSummary: "Cleared kitchen drain",
        billedAmount: "300.00",
        amountReceived: "100.00",
        paymentMethod: "CASH",
      },
      employee
    );
    const job2 = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Priya Owes",
        customerPhone: owingPhone,
        serviceSnapshot: "Faucet repair",
        workDate: "2026-11-21",
        workSummary: "Fixed leaking faucet",
        billedAmount: "150.00",
        amountReceived: "0.00",
      },
      employee
    );
    expect(job1.customerId.toString()).toBe(job2.customerId.toString());

    // Fully paid customer must not appear on the sheet at all.
    const paidJob = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Fatima Paid",
        customerPhone: "555-3102",
        serviceSnapshot: "Toilet install",
        workDate: "2026-11-20",
        workSummary: "Installed new toilet",
        billedAmount: "400.00",
        amountReceived: "400.00",
        paymentMethod: "CARD",
      },
      employee
    );

    const rows = await getCustomerBalanceSheetForActor();
    const owingRow = rows.find((row) => row.customerId === job1.customerId.toString());
    const paidRow = rows.find((row) => row.customerId === paidJob.customerId.toString());

    expect(owingRow).toBeDefined();
    // Job1: 300 billed - 100 paid = 200 outstanding. Job2: 150 billed - 0 = 150.
    expect(owingRow.totalOutstandingMinor).toBe(35000);
    expect(owingRow.totalBilledMinor).toBe(45000);
    expect(owingRow.jobCount).toBe(2);
    // Multiple jobs in the group => no single jobReportId shortcut link.
    expect(owingRow.jobReportId).toBeNull();
    expect(owingRow.name).toBe("Priya Owes");
    expect(owingRow.phone).toBe(owingPhone);

    expect(paidRow).toBeUndefined();
  });

  it("groups a job report with no linked Customer by its phone+name snapshot, and the key round-trips through getCustomerDetailForActor", async () => {
    const employee = await createEmployeeActor();

    // Every current service-layer path (findOrCreateCustomerByPhone) always
    // links a real Customer, even for a MANUAL job with no phone - so a
    // JobReport with a genuinely unset customerId can't be produced through
    // the public service API today. The schema still models customerId as
    // optional (spec 9.6: "optional Customer reference") for a future path
    // that might not resolve one, so this constructs that document directly
    // to verify the aggregation's defensive snapshot-key branch actually
    // works, rather than skipping it because no current caller reaches it.
    const jobReportNumber = await nextReferenceNumber("jobReport");
    const report = await JobReport.create({
      jobReportNumber,
      source: "MANUAL",
      customerSnapshot: { name: "Walk-in Customer", phone: "555-3150" },
      serviceSnapshot: "Emergency leak",
      workDate: "2026-11-22",
      workSummary: "Stopped active leak",
      performedBy: employee.id,
      createdBy: employee.id,
      status: "SUBMITTED",
      submittedAt: new Date(),
      initialBilledAmountMinor: 12000,
      currencyCode: BUSINESS_CURRENCY_CODE,
    });
    expect(report.customerId).toBeUndefined();

    const transactionNumber = await nextReferenceNumber("transaction");
    await LedgerTransaction.create({
      transactionNumber,
      jobReportId: report._id,
      customerSnapshot: { name: "Walk-in Customer", phone: "555-3150" },
      type: "CHARGE",
      signedAmountMinor: 12000,
      currencyCode: BUSINESS_CURRENCY_CODE,
      description: "Charge for emergency leak",
      recordedBy: employee.id,
    });

    const rows = await getCustomerBalanceSheetForActor();
    const row = rows.find((r) => r.jobReportId === report._id.toString());

    expect(row).toBeDefined();
    expect(row.customerId).toBeNull();
    expect(row.customerKey.startsWith("snap_")).toBe(true);
    expect(row.totalOutstandingMinor).toBe(12000);
    expect(row.name).toBe("Walk-in Customer");

    // The encoded key must resolve back to the same job via the detail query
    // - this is the exact round trip the "View / Edit" link on the ledger
    // page depends on.
    const detail = await getCustomerDetailForActor(row.customerKey);
    expect(detail).not.toBeNull();
    expect(detail.jobs).toHaveLength(1);
    expect(detail.jobs[0].id).toBe(report._id.toString());
  });

  it("keeps a later payment from dropping a customer below zero visibility and never mixes two customers' sums", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    const customerA = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Customer A",
        customerPhone: "555-3201",
        serviceSnapshot: "Pipe repair",
        workDate: "2026-11-23",
        workSummary: "Repaired pipe",
        billedAmount: "500.00",
        amountReceived: "500.00",
        paymentMethod: "CASH",
      },
      employee
    );
    // A refund re-opens a balance after full payment - must still show up.
    await recordRefund(customerA._id, { amount: "50.00", reason: "Partial dissatisfaction credit" }, admin);

    const customerB = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Customer B",
        customerPhone: "555-3202",
        serviceSnapshot: "Heater install",
        workDate: "2026-11-23",
        workSummary: "Installed water heater",
        billedAmount: "900.00",
        amountReceived: "0.00",
      },
      employee
    );

    const rows = await getCustomerBalanceSheetForActor();
    const rowA = rows.find((r) => r.customerId === customerA.customerId.toString());
    const rowB = rows.find((r) => r.customerId === customerB.customerId.toString());

    expect(rowA.totalOutstandingMinor).toBe(5000);
    expect(rowB.totalOutstandingMinor).toBe(90000);
    // Each row's billed total must reflect only its own customer's charges,
    // not an accidental cross-group sum from the $lookup/$group pipeline.
    expect(rowA.totalBilledMinor).toBe(50000);
    expect(rowB.totalBilledMinor).toBe(90000);
  });
});
