// Recomputes every Customer.cachedBalanceMinor from the real ledger and
// corrects any drift. The cache is written transactionally alongside every
// ledger mutation (see src/server/services/ledgerService.js), so in normal
// operation this should report zero corrections - this is a safety net to
// run on demand, not a step required for the cache to stay trustworthy day
// to day (PRODUCTION_READINESS_PLAN.md §1.3 option (b)).
//
// Imports the real customerService.reconcileCustomerBalances rather than
// duplicating its aggregation logic, via scripts/run-with-aliases.mjs so
// "@/..." imports resolve the same way they do in the real app (see
// scripts/lib/alias-loader.mjs) - unlike bootstrap-admin.js, which
// duplicates the User schema inline (PRODUCTION_READINESS_PLAN.md §7.2).
//
// Usage: node scripts/run-with-aliases.mjs scripts/reconcile-customer-balances.mjs

import "dotenv/config";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { reconcileCustomerBalances } from "@/server/services/customerService";

async function main() {
  await connectToDatabase();

  const { checked, corrected, mismatches } = await reconcileCustomerBalances();

  console.log(`Checked ${checked} customer(s). Corrected ${corrected} mismatch(es).`);
  for (const mismatch of mismatches) {
    console.log(
      `  customer ${mismatch.customerId}: cached ${mismatch.cachedBalanceMinor} -> real ${mismatch.realBalanceMinor}`
    );
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error("Reconciliation failed:", error.message);
  process.exit(1);
});
