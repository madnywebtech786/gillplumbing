import { describe, expect, it } from "vitest";
import { createAdminActor, createEmployeeActor } from "./helpers.js";
import {
  createAndSubmitJobReport,
  createDraft,
  voidJobReport,
  deleteJobReport,
} from "@/server/services/jobReportService";
import { createBooking } from "@/server/services/bookingService";
import { getCustomerBalance, addPayment } from "@/server/services/ledgerService";
import JobReport from "@/models/JobReport";
import LedgerTransaction from "@/models/LedgerTransaction";
import Customer from "@/models/Customer";
import Booking from "@/models/Booking";
import AuditLog from "@/models/AuditLog";
import { AUDIT_ACTION } from "@/constants/statuses";

async function cachedBalanceOf(customerId) {
  const customer = await Customer.findById(customerId).lean();
  return customer.cachedBalanceMinor;
}

// Covers the client's "revert what it caused, nothing relevant remains"
// request: deleting a SUBMITTED/VOIDED job report must remove every ledger
// transaction it caused, correct the customer's cached balance to exactly
// what it would be had those transactions never existed, undo the
// booking's auto-COMPLETED status if (and only if) this report is what
// caused it, remove a now-unreferenced Customer this report's own
// submission created, and leave only an audit-log trace behind.
describe("job report deletion (full revert)", () => {
  it("employee cannot delete a submitted job report", async () => {
    const employee = await createEmployeeActor();
    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Alpha",
        customerPhone: "555-5001",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "100.00",
        amountReceived: "0.00",
      },
      employee
    );

    await expect(deleteJobReport(job._id, employee)).rejects.toThrow(/admin/i);
    expect(await JobReport.findById(job._id)).not.toBeNull();
  });

  it("a DRAFT report cannot be deleted through this path", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();
    const draft = await createDraft(
      {
        source: "MANUAL",
        customerName: "Bravo",
        customerPhone: "555-5002",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
      },
      employee
    );

    await expect(deleteJobReport(draft._id, admin)).rejects.toThrow(/draft/i);
    expect(await JobReport.findById(draft._id)).not.toBeNull();
  });

  it("deleting a submitted, unpaid report removes the report, the charge, and zeroes the cached balance", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();
    // A booking for the same phone number keeps the Customer alive after
    // deletion, so this test can assert the cache invariant on its own,
    // independent of the separate Customer-cleanup behavior covered by its
    // own dedicated tests below.
    await createBooking(
      {
        customerName: "Charlie",
        customerPhone: "555-5003",
        addressLine1: "10 Oak St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-26",
        scheduledTime: "09:00",
      },
      admin
    );
    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Charlie",
        customerPhone: "555-5003",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "200.00",
        amountReceived: "0.00",
      },
      employee
    );
    const { customerId } = job;
    expect(await cachedBalanceOf(customerId)).toBe(20000);

    const result = await deleteJobReport(job._id, admin);

    expect(await JobReport.findById(job._id)).toBeNull();
    expect(await LedgerTransaction.find({ jobReportId: job._id })).toHaveLength(0);
    expect(await getCustomerBalance(customerId)).toBe(0);
    expect(await cachedBalanceOf(customerId)).toBe(0);
    expect(result.removedTransactionCount).toBe(1);
    expect(result.netAppliedMinorReverted).toBe(20000);
  });

  it("deleting a report with multiple postings (charge, extra payment) removes all of them and nets the cache to zero", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();
    await createBooking(
      {
        customerName: "Delta",
        customerPhone: "555-5004",
        addressLine1: "11 Oak St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-26",
        scheduledTime: "09:00",
      },
      admin
    );
    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Delta",
        customerPhone: "555-5004",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "300.00",
        amountReceived: "100.00",
        paymentMethod: "CASH",
      },
      employee
    );
    const { customerId } = job;
    await addPayment(job._id, { amount: "200.00", paymentMethod: "CASH" }, admin);
    expect(await cachedBalanceOf(customerId)).toBe(0);

    const result = await deleteJobReport(job._id, admin);

    expect(await LedgerTransaction.find({ jobReportId: job._id })).toHaveLength(0);
    expect(await getCustomerBalance(customerId)).toBe(0);
    expect(await cachedBalanceOf(customerId)).toBe(0);
    expect(result.removedTransactionCount).toBe(3);
    expect(result.netAppliedMinorReverted).toBe(0);
  });

  it("deleting an already-VOIDED report also removes its reversal rows left behind by void", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();
    await createBooking(
      {
        customerName: "Echo",
        customerPhone: "555-5005",
        addressLine1: "12 Oak St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-26",
        scheduledTime: "09:00",
      },
      admin
    );
    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Echo",
        customerPhone: "555-5005",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "150.00",
        amountReceived: "150.00",
        paymentMethod: "CARD",
      },
      employee
    );
    const { customerId } = job;
    await voidJobReport(job._id, { voidReason: "Duplicate entry" }, admin);
    // Voided: charge + payment + 2 reversals = 4 rows, net 0.
    expect(await LedgerTransaction.find({ jobReportId: job._id })).toHaveLength(4);
    expect(await cachedBalanceOf(customerId)).toBe(0);

    const result = await deleteJobReport(job._id, admin);

    expect(await JobReport.findById(job._id)).toBeNull();
    expect(await LedgerTransaction.find({ jobReportId: job._id })).toHaveLength(0);
    expect(await getCustomerBalance(customerId)).toBe(0);
    expect(await cachedBalanceOf(customerId)).toBe(0);
    expect(result.removedTransactionCount).toBe(4);
  });

  it("removes a Customer this report's own submission created, if nothing else references it", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();
    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Foxtrot",
        customerPhone: "555-5006",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "100.00",
        amountReceived: "100.00",
        paymentMethod: "CASH",
      },
      employee
    );
    const { customerId } = job;
    expect(await Customer.findById(customerId)).not.toBeNull();

    const result = await deleteJobReport(job._id, admin);

    expect(await Customer.findById(customerId)).toBeNull();
    expect(result.customerRemoved).toBe(true);
  });

  it("keeps the Customer when a booking still references it, even after the job report is deleted", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "Golf",
        customerPhone: "555-5007",
        addressLine1: "1 Pine St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-24",
        scheduledTime: "09:00",
      },
      admin
    );
    const job = await createAndSubmitJobReport(
      {
        source: "BOOKING",
        bookingId: booking._id.toString(),
        serviceSnapshot: "Drain Cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "100.00",
        amountReceived: "0.00",
      },
      admin
    );
    const { customerId } = job;

    await deleteJobReport(job._id, admin);

    expect(await Customer.findById(customerId)).not.toBeNull();
  });

  it("reverts the booking's auto-COMPLETED status back to its real previous status when this report caused it", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "Hotel",
        customerPhone: "555-5008",
        addressLine1: "2 Pine St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-24",
        scheduledTime: "09:00",
      },
      admin
    );
    await Booking.updateOne({ _id: booking._id }, { $set: { status: "CONFIRMED" } });

    const job = await createAndSubmitJobReport(
      {
        source: "BOOKING",
        bookingId: booking._id.toString(),
        serviceSnapshot: "Drain Cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "100.00",
        amountReceived: "0.00",
      },
      admin
    );

    const completedBooking = await Booking.findById(booking._id).lean();
    expect(completedBooking.status).toBe("COMPLETED");

    const result = await deleteJobReport(job._id, admin);

    const revertedBooking = await Booking.findById(booking._id).lean();
    expect(revertedBooking.status).toBe("CONFIRMED");
    expect(result.bookingRevertedTo).toBe("CONFIRMED");
  });

  it("does NOT revert the booking when a second, still-submitted report against the same booking also justifies COMPLETED", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "India",
        customerPhone: "555-5009",
        addressLine1: "3 Pine St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-24",
        scheduledTime: "09:00",
      },
      admin
    );

    const firstJob = await createAndSubmitJobReport(
      {
        source: "BOOKING",
        bookingId: booking._id.toString(),
        serviceSnapshot: "Drain Cleaning",
        workDate: "2026-12-24",
        workSummary: "First visit",
        billedAmount: "100.00",
        amountReceived: "0.00",
      },
      admin
    );
    // A second employee's report against the same booking - the codebase's
    // own guard keeps the booking at COMPLETED without re-triggering a
    // redundant history entry for this one.
    await createAndSubmitJobReport(
      {
        source: "BOOKING",
        bookingId: booking._id.toString(),
        serviceSnapshot: "Drain Cleaning",
        workDate: "2026-12-24",
        workSummary: "Second visit",
        billedAmount: "50.00",
        amountReceived: "0.00",
      },
      admin
    );

    const result = await deleteJobReport(firstJob._id, admin);

    const bookingAfter = await Booking.findById(booking._id).lean();
    expect(bookingAfter.status).toBe("COMPLETED");
    expect(result.bookingRevertedTo).toBeUndefined();
  });

  it("leaves an audit trail behind after the report itself is gone", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();
    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Juliet",
        customerPhone: "555-5010",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-24",
        workSummary: "Cleared drain",
        billedAmount: "100.00",
        amountReceived: "0.00",
      },
      employee
    );
    const jobReportId = job._id;

    await deleteJobReport(jobReportId, admin);

    const auditEntry = await AuditLog.findOne({
      entityId: jobReportId,
      action: AUDIT_ACTION.JOB_REPORT_DELETED,
    }).lean();
    expect(auditEntry).not.toBeNull();
    expect(auditEntry.actorUserId.toString()).toBe(admin.id);
  });
});
