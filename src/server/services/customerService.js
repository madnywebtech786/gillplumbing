import "server-only";
import { connectToDatabase } from "@/lib/db/mongoose";
import Customer from "@/models/Customer";
import LedgerTransaction from "@/models/LedgerTransaction";

// No customer search UI in V1 (confirmed with client - inquiries/bookings
// are often one-time customers). We still link a Customer record by exact
// phone match so ledger/customer-balance aggregation works later without
// a data backfill. Creation is silent - no extra step for the employee.
export async function findOrCreateCustomerByPhone({ name, phone, email, createdBy }, session) {
  await connectToDatabase();

  const normalizedPhone = phone?.trim();

  if (normalizedPhone) {
    const existing = await Customer.findOne({ phone: normalizedPhone }).session(session ?? null).lean();
    if (existing) {
      return existing;
    }
  }

  const customer = await Customer.create(
    [
      {
        name,
        phone: normalizedPhone || undefined,
        email: email || undefined,
        createdBy,
      },
    ],
    { session }
  );

  return customer[0];
}

// Recomputes every Customer's real balance straight from LedgerTransaction
// (same $group-by-customerId sum getCustomerBalanceSheetForActor uses - the
// aggregation IS the source of truth, per spec §6.6) and corrects any
// Customer.cachedBalanceMinor that has drifted from it.
//
// cachedBalanceMinor is written transactionally alongside every ledger
// mutation (see ledgerService.js's applyCustomerBalanceDelta), so in normal
// operation it should never drift. This exists as a reconciliation
// safety net - run it on demand (scripts/reconcile-customer-balances.js)
// to verify the cache against the real ledger, not as a step required for
// the cache to be trustworthy day-to-day (PRODUCTION_READINESS_PLAN.md
// §1.3 option (b)).
export async function reconcileCustomerBalances() {
  await connectToDatabase();

  const realBalances = await LedgerTransaction.aggregate([
    { $match: { customerId: { $ne: null } } },
    { $group: { _id: "$customerId", total: { $sum: "$signedAmountMinor" } } },
  ]);
  const realBalanceByCustomerId = new Map(realBalances.map((row) => [row._id.toString(), row.total]));

  const customers = await Customer.find({}, { cachedBalanceMinor: 1 }).lean();

  const mismatches = [];
  const bulkOps = [];
  for (const customer of customers) {
    const realBalance = realBalanceByCustomerId.get(customer._id.toString()) ?? 0;
    if (realBalance !== customer.cachedBalanceMinor) {
      mismatches.push({
        customerId: customer._id.toString(),
        cachedBalanceMinor: customer.cachedBalanceMinor,
        realBalanceMinor: realBalance,
      });
      bulkOps.push({
        updateOne: { filter: { _id: customer._id }, update: { $set: { cachedBalanceMinor: realBalance } } },
      });
    }
  }

  if (bulkOps.length > 0) {
    await Customer.bulkWrite(bulkOps);
  }

  return { checked: customers.length, corrected: mismatches.length, mismatches };
}
