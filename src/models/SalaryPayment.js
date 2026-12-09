import mongoose from "mongoose";

const SalaryPaymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Survives the employee being renamed/deactivated later, same reasoning
    // as customerSnapshot on Booking/JobReport/LedgerTransaction - a payment
    // record should read correctly even if the employee's current profile
    // has since changed.
    employeeSnapshot: {
      name: { type: String, required: true },
      email: { type: String, required: true },
    },
    amountMinor: { type: Number, required: true, min: 1 },
    currencyCode: { type: String, required: true },
    // The date the admin picked for this payment (defaults to today in the
    // form) - not necessarily the same as createdAt, same distinction
    // JobReport.workDate makes from its own createdAt.
    paidAt: { type: Date, required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    note: { type: String, trim: true },
  },
  { timestamps: true }
);

SalaryPaymentSchema.index({ employeeId: 1, paidAt: -1 });
SalaryPaymentSchema.index({ paidAt: -1 });

export default mongoose.models.SalaryPayment || mongoose.model("SalaryPayment", SalaryPaymentSchema);
