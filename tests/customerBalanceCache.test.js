import { describe, expect, it } from "vitest";
import { createAdminActor, createEmployeeActor } from "./helpers.js";
import { createAndSubmitJobReport, voidJobReport } from "@/server/services/jobReportService";
import {
  addPayment,
  addCharge,
  addAdjustment,
  recordRefund,
  reverseTransaction,
  getCustomerBalance,
} from "@/server/services/ledgerService";
import { reconcileCustomerBalances } from "@/server/services/customerService";
import Customer from "@/models/Customer";

// Covers Customer.cachedBalanceMinor (PRODUCTION_READINESS_PLAN.md §1.3
// option (b)): every ledger mutator must keep it in exact step with the
// real ledger sum (getCustomerBalance, which independently re-derives the
// balance from LedgerTransaction - not the cache), and
// reconcileCustomerBalances must correct it if it's ever made to drift.
async function cachedBalanceOf(customerId) {
  const customer = await Customer.findById(customerId).lean();
  return customer.cachedBalanceMinor;
}

describe("Customer.cachedBalanceMinor (balance cache + reconciliation)", () => {
  it("tracks the initial charge+payment, a later charge, an adjustment, a refund, and a reversal, matching the real ledger sum at every step", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Cache Test Customer",
        customerPhone: "555-4001",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-11-24",
        workSummary: "Cleared drain",
        billedAmount: "300.00",
        amountReceived: "100.00",
        paymentMethod: "CASH",
      },
      employee
    );
    const { customerId } = job;

    // Initial CHARGE 300 - PAYMENT 100 => outstanding 200.
    expect(await cachedBalanceOf(customerId)).toBe(20000);
    expect(await getCustomerBalance(customerId)).toBe(20000);

    await addCharge(job._id, { amount: "50.00", description: "Extra work" }, admin);
    // +50 => 250.
    expect(await cachedBalanceOf(customerId)).toBe(25000);
    expect(await getCustomerBalance(customerId)).toBe(25000);

    const payment = await addPayment(job._id, { amount: "250.00", paymentMethod: "CASH" }, admin);
    // -250 => 0.
    expect(await cachedBalanceOf(customerId)).toBe(0);
    expect(await getCustomerBalance(customerId)).toBe(0);

    await addAdjustment(job._id, { newBilledAmount: "400.00", reason: "Found more work" }, admin);
    // Effective billed was 350 (300 + 50); new billed 400 => +50 adjustment => 50 outstanding.
    expect(await cachedBalanceOf(customerId)).toBe(5000);
    expect(await getCustomerBalance(customerId)).toBe(5000);

    await recordRefund(job._id, { amount: "20.00", reason: "Goodwill credit" }, admin);
    // Refund increases balance owed (schema: positive = increases balance) => +20 => 70.
    expect(await cachedBalanceOf(customerId)).toBe(7000);
    expect(await getCustomerBalance(customerId)).toBe(7000);

    // Reversing the 250 payment re-adds 250 to the balance owed => 70 + 250 = 320.
    await reverseTransaction(payment._id, { reason: "Payment was recorded in error" }, admin);
    expect(await cachedBalanceOf(customerId)).toBe(32000);
    expect(await getCustomerBalance(customerId)).toBe(32000);

    // Cache must already equal the real ledger sum; reconciliation should
    // find and correct nothing for this customer.
    const { mismatches } = await reconcileCustomerBalances();
    expect(mismatches.find((m) => m.customerId === customerId.toString())).toBeUndefined();
  });

  it("keeps the cache in step when a job report is voided (reversal via voidJobReport, not reverseTransaction directly)", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Void Test Customer",
        customerPhone: "555-4002",
        serviceSnapshot: "Faucet repair",
        workDate: "2026-11-24",
        workSummary: "Fixed faucet",
        billedAmount: "150.00",
        amountReceived: "150.00",
        paymentMethod: "CARD",
      },
      employee
    );
    const { customerId } = job;

    // Fully paid => 0 outstanding before voiding.
    expect(await cachedBalanceOf(customerId)).toBe(0);

    await voidJobReport(job._id, { voidReason: "Duplicate entry" }, admin);

    // Voiding reverses both the CHARGE and PAYMENT; net effect on balance
    // owed is still 0 (150 - 150 reversed is still a net-zero swing), but
    // the cache must reach that by actually applying both reversal deltas,
    // not by coincidentally never being touched.
    const realBalance = await getCustomerBalance(customerId);
    expect(await cachedBalanceOf(customerId)).toBe(realBalance);
    expect(realBalance).toBe(0);
  });

  it("reconcileCustomerBalances corrects a cache that has drifted from the real ledger", async () => {
    const employee = await createEmployeeActor();

    const job = await createAndSubmitJobReport(
      {
        source: "MANUAL",
        customerName: "Drift Test Customer",
        customerPhone: "555-4003",
        serviceSnapshot: "Toilet install",
        workDate: "2026-11-24",
        workSummary: "Installed toilet",
        billedAmount: "400.00",
        amountReceived: "0.00",
      },
      employee
    );
    const { customerId } = job;

    // Simulate drift by writing a wrong value directly, bypassing the
    // transactional delta path entirely.
    await Customer.updateOne({ _id: customerId }, { $set: { cachedBalanceMinor: 999999 } });
    expect(await cachedBalanceOf(customerId)).toBe(999999);

    const { checked, corrected, mismatches } = await reconcileCustomerBalances();

    expect(checked).toBeGreaterThanOrEqual(1);
    expect(corrected).toBeGreaterThanOrEqual(1);
    const mismatch = mismatches.find((m) => m.customerId === customerId.toString());
    expect(mismatch).toBeDefined();
    expect(mismatch.cachedBalanceMinor).toBe(999999);
    expect(mismatch.realBalanceMinor).toBe(40000);

    expect(await cachedBalanceOf(customerId)).toBe(40000);

    // Running it again immediately must be a no-op for this customer.
    const second = await reconcileCustomerBalances();
    expect(second.mismatches.find((m) => m.customerId === customerId.toString())).toBeUndefined();
  });
});
