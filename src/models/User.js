import mongoose from "mongoose";
import { ALL_ROLES, ROLES } from "@/constants/roles";

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ALL_ROLES, required: true, default: ROLES.EMPLOYEE },
    isActive: { type: Boolean, default: true },
    salaryType: { type: String, enum: ["FIXED", "VARIABLE"], default: "VARIABLE" },
    // Only meaningful when salaryType is "FIXED" - left unset (not 0) when
    // VARIABLE, same as JobReport's optional draft-payment fields staying
    // unset rather than a sentinel zero when not applicable.
    fixedSalaryAmountMinor: { type: Number, min: 0 },
    lastLoginAt: { type: Date },
    // Day key (e.g. "2026-12-04") of the last time this user dismissed the
    // Today's Overview dashboard modal - compared against getTodayDayKey()
    // to decide whether to auto-open it again. A day key, not a Date,
    // because the comparison that matters is "same business day," matching
    // JobReport.workDate's same reasoning (spec 13.1 timezone-boundary
    // handling).
    lastSeenOverviewDayKey: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, isActive: 1 });

export default mongoose.models.User || mongoose.model("User", UserSchema);
