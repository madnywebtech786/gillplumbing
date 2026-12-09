import { describe, expect, it } from "vitest";
import { createInquirySchema, closeInquirySchema } from "@/lib/validation/inquiry";
import { jobReportSchema, voidJobReportSchema } from "@/lib/validation/jobReport";
import { addChargeSchema, addAdjustmentSchema } from "@/lib/validation/ledger";
import { createBookingSchema, cancelBookingSchema } from "@/lib/validation/booking";
import { createEmployeeSchema } from "@/lib/validation/employee";
import { loginSchema } from "@/lib/validation/auth";

// Covers PRODUCTION_READINESS_PLAN.md §3.3: every free-text field must
// reject an unreasonably long value instead of accepting it silently
// (spec §12.1 - previously only 1 of 51 z.string() fields had a .max()).
// Not exhaustive over all 30+ newly-capped fields - one short-field and one
// narrative-field representative per schema file, plus the bcrypt
// 72-byte-truncation boundary specifically, since that one is a real
// correctness fix, not just a length-hygiene one.
describe("validation max-length enforcement (§3.3)", () => {
  it("rejects an overlong short/reason field but accepts one at the boundary", () => {
    const tooLong = "x".repeat(501);
    const atLimit = "x".repeat(500);

    expect(closeInquirySchema.safeParse({ closeReason: tooLong }).success).toBe(false);
    expect(closeInquirySchema.safeParse({ closeReason: atLimit }).success).toBe(true);

    expect(voidJobReportSchema.safeParse({ voidReason: tooLong }).success).toBe(false);
    expect(cancelBookingSchema.safeParse({ cancelReason: tooLong }).success).toBe(false);

    expect(
      addAdjustmentSchema.safeParse({ newBilledAmount: "10.00", reason: tooLong }).success
    ).toBe(false);
  });

  it("rejects an overlong narrative/textarea field but accepts one at the boundary", () => {
    const tooLong = "x".repeat(5001);
    const atLimit = "x".repeat(5000);

    expect(
      createInquirySchema.safeParse({
        customerName: "Test",
        customerPhone: "555-0000",
        addressLine1: "1 Main St",
        callSummary: tooLong,
      }).success
    ).toBe(false);
    expect(
      createInquirySchema.safeParse({
        customerName: "Test",
        customerPhone: "555-0000",
        addressLine1: "1 Main St",
        callSummary: atLimit,
      }).success
    ).toBe(true);

    expect(
      jobReportSchema.safeParse({
        source: "MANUAL",
        customerName: "Test",
        serviceSnapshot: "Drain cleaning",
        workDate: "2026-12-05",
        workSummary: tooLong,
      }).success
    ).toBe(false);

    expect(
      addChargeSchema.safeParse({ amount: "10.00", description: tooLong }).success
    ).toBe(false);
  });

  it("caps name/email/phone fields at 200/200/30 chars", () => {
    const base = {
      customerName: "a".repeat(201),
      customerPhone: "5".repeat(31),
      addressLine1: "1 Main St",
      serviceName: "DRAIN_CLEANING",
      scheduledDate: "2026-12-05",
      scheduledTime: "10:00",
    };
    const result = createBookingSchema.safeParse(base);
    expect(result.success).toBe(false);
    const issuePaths = result.error.issues.map((issue) => issue.path[0]);
    expect(issuePaths).toContain("customerName");
    expect(issuePaths).toContain("customerPhone");
  });

  it("rejects a password longer than bcrypt's 72-byte truncation boundary", () => {
    const at72 = "a".repeat(72);
    const over72 = "a".repeat(73);

    expect(
      createEmployeeSchema.safeParse({
        name: "Test Employee",
        email: "test@example.com",
        password: at72,
      }).success
    ).toBe(true);
    expect(
      createEmployeeSchema.safeParse({
        name: "Test Employee",
        email: "test@example.com",
        password: over72,
      }).success
    ).toBe(false);

    // loginSchema's password cap exists to reject a too-long password with a
    // clear message rather than letting bcrypt.compare silently truncate it
    // - it must match the same 72-char boundary createEmployeeSchema enforces
    // on write, or a password that was valid to set could never log in.
    expect(loginSchema.safeParse({ email: "test@example.com", password: over72 }).success).toBe(false);
  });
});
