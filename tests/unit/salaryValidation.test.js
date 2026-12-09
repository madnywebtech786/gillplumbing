import { describe, expect, it } from "vitest";
import { recordSalaryPaymentSchema } from "@/lib/validation/salary";
import { updateEmployeeSchema } from "@/lib/validation/employee";

describe("recordSalaryPaymentSchema", () => {
  it("accepts a valid payment", () => {
    const result = recordSalaryPaymentSchema.safeParse({
      employeeId: "507f1f77bcf86cd799439011",
      amount: "2500.00",
      paidAt: "2026-12-09",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a missing employeeId", () => {
    const result = recordSalaryPaymentSchema.safeParse({
      employeeId: "",
      amount: "2500.00",
      paidAt: "2026-12-09",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an overlong note", () => {
    const result = recordSalaryPaymentSchema.safeParse({
      employeeId: "507f1f77bcf86cd799439011",
      amount: "2500.00",
      paidAt: "2026-12-09",
      note: "x".repeat(501),
    });
    expect(result.success).toBe(false);
  });
});

describe("updateEmployeeSchema salary cross-field rule", () => {
  it("requires fixedSalaryAmount when salaryType is FIXED", () => {
    const result = updateEmployeeSchema.safeParse({
      name: "Alex Tech",
      salaryType: "FIXED",
      fixedSalaryAmount: "",
    });
    expect(result.success).toBe(false);
  });

  it("accepts FIXED with a valid amount", () => {
    const result = updateEmployeeSchema.safeParse({
      name: "Alex Tech",
      salaryType: "FIXED",
      fixedSalaryAmount: "3000.00",
    });
    expect(result.success).toBe(true);
  });

  it("accepts VARIABLE with no amount at all", () => {
    const result = updateEmployeeSchema.safeParse({
      name: "Alex Tech",
      salaryType: "VARIABLE",
    });
    expect(result.success).toBe(true);
  });

  it("accepts VARIABLE even if a stray amount was submitted", () => {
    const result = updateEmployeeSchema.safeParse({
      name: "Alex Tech",
      salaryType: "VARIABLE",
      fixedSalaryAmount: "3000.00",
    });
    expect(result.success).toBe(true);
  });
});
