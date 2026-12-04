import { describe, expect, it } from "vitest";
import { createAdminActor, createEmployeeActor } from "./helpers.js";
import { createAndSubmitJobReport } from "@/server/services/jobReportService";
import { addPayment, recordRefund, addAdjustment } from "@/server/services/ledgerService";
import { getBusinessReport } from "@/server/queries/reports";
import { getAdminDashboardData } from "@/server/queries/dashboard";
import { getTodayDayKey } from "@/lib/dates/business-time";

// Covers the $group aggregation rewrites in getBusinessReport (billed/
// collected/refunded/outstanding) and getAdminDashboardData (all-time
// outstanding) - PRODUCTION_READINESS_PLAN.md §1.1/§1.2. Neither function
// had any test coverage before this rewrite; these verify the aggregated
// totals match a hand-computed expectation from a mixed-transaction
// fixture, the same way tests/financialReconciliation.test.js already does
// for the service layer.
describe("getBusinessReport and getAdminDashboardData aggregation totals", () => {
  it("getBusinessReport's billed/collected/refunded/outstanding reconcile with a mixed fixture", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    // Job 1: 500 billed, 300 collected at submission, then a 50 upward
    // adjustment (billed becomes part of the "billed" total too).
    const job1 = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Report Fixture A",
        customerPhone: "555-4101",
        serviceSnapshot: "Water heater service",
        workDate: "2026-11-24",
        workSummary: "Serviced water heater",
        billedAmount: "500.00",
        amountReceived: "300.00",
        paymentMethod: "CASH",
      },
      employee
    );
    await addAdjustment(job1._id, { newBilledAmount: "550.00", reason: "Extra part required" }, admin);

    // Job 2: 200 billed, fully paid at submission, then a 30 refund.
    const job2 = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Report Fixture B",
        customerPhone: "555-4102",
        serviceSnapshot: "Drain snaking",
        workDate: "2026-11-24",
        workSummary: "Cleared blocked drain",
        billedAmount: "200.00",
        amountReceived: "200.00",
        paymentMethod: "CARD",
      },
      employee
    );
    await recordRefund(job2._id, { amount: "30.00", reason: "Service issue credit" }, admin);

    const report = await getBusinessReport({});

    // billed = CHARGE + ADJUSTMENT = (500 + 200) + 50 = 750.
    expect(report.billedMinor).toBe(75000);
    // collected = PAYMENT magnitude = 300 + 200 = 500.
    expect(report.collectedMinor).toBe(50000);
    // refunded = REFUND = 30.
    expect(report.refundedMinor).toBe(3000);
    // outstanding = sum of every signed delta across both jobs:
    // job1: 550 - 300 = 250; job2: 200 - 200 + 30 = 30. Total 280.
    expect(report.outstandingMinor).toBe(28000);
  });

  it("getAdminDashboardData's outstanding balance matches the sum of every posted ledger transaction", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Dashboard Fixture",
        customerPhone: "555-4201",
        serviceSnapshot: "Pipe inspection",
        workDate: getTodayDayKey(),
        workSummary: "Inspected pipes",
        billedAmount: "400.00",
        amountReceived: "100.00",
        paymentMethod: "CASH",
      },
      employee
    );
    await addPayment(job._id, { amount: "50.00", paymentMethod: "CARD" }, admin);

    const before = await getAdminDashboardData();
    const anotherJob = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Dashboard Fixture 2",
        customerPhone: "555-4202",
        serviceSnapshot: "Faucet swap",
        workDate: getTodayDayKey(),
        workSummary: "Swapped faucet",
        billedAmount: "75.00",
        amountReceived: "0.00",
      },
      employee
    );
    const after = await getAdminDashboardData();

    // Outstanding must grow by exactly the new job's full unpaid balance
    // (75.00) between the two reads - proves the aggregation reflects a
    // fresh, un-cached sum rather than a stale/partial one.
    expect(after.totalOutstandingMinor - before.totalOutstandingMinor).toBe(7500);
    // First job: 400 billed - 100 - 50 paid = 250 outstanding (before the
    // second job exists).
    expect(before.totalOutstandingMinor).toBe(25000);
    expect(after.totalOutstandingMinor).toBe(32500);
  });
});
