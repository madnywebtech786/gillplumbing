import mongoose from "mongoose";

const CustomerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Cached running balance (PRODUCTION_READINESS_PLAN.md §1.3 option (b)).
    // Not the source of truth - every write happens transactionally
    // alongside the ledger transaction that changes it (see
    // ledgerService.js's applyCustomerBalanceDelta), and
    // reconcileCustomerBalances (src/server/services/customerService.js)
    // recomputes the real value from LedgerTransaction via aggregation and
    // corrects any drift. Spec §6.6 allows this as long as both hold.
    cachedBalanceMinor: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

CustomerSchema.index({ phone: 1 });
CustomerSchema.index({ name: 1 });
CustomerSchema.index({ cachedBalanceMinor: 1 });

export default mongoose.models.Customer || mongoose.model("Customer", CustomerSchema);
