import { describe, expect, it } from "vitest";
import { createAdminActor, createEmployeeActor } from "./helpers.js";
import { recordSalaryPayment, getSalaryConfigDefaultAmount } from "@/server/services/salaryService";
import SalaryPayment from "@/models/SalaryPayment";
import AuditLog from "@/models/AuditLog";

describe("recordSalaryPayment", () => {
  it("creates a payment with a generated payment number and an audit event", async () => {
    const admin = await createAdminActor();
    const employee = await createEmployeeActor();

    const payment = await recordSalaryPayment(
      { employeeId: employee.id, amount: "2500.00", paidAt: "2026-12-09", note: "December salary" },
      admin
    );

    expect(payment.paymentNumber).toMatch(/^SAL-\d{6}$/);
    expect(payment.amountMinor).toBe(250000);
    expect(payment.employeeId.toString()).toBe(employee.id);
    expect(payment.employeeSnapshot.name).toBe(employee._doc.name);

    const stored = await SalaryPayment.findById(payment._id).lean();
    expect(stored).not.toBeNull();

    const auditEntries = await AuditLog.find({ entityId: payment._id }).lean();
    expect(auditEntries).toHaveLength(1);
    expect(auditEntries[0].action).toBe("SALARY_PAYMENT_RECORDED");
  });

  it("rejects a non-admin actor", async () => {
    const employee = await createEmployeeActor();
    const otherEmployee = await createEmployeeActor();

    await expect(
      recordSalaryPayment(
        { employeeId: employee.id, amount: "1000.00", paidAt: "2026-12-09" },
        otherEmployee
      )
    ).rejects.toThrow(/admin/i);
  });

  it("rejects a non-existent employee", async () => {
    const admin = await createAdminActor();

    await expect(
      recordSalaryPayment(
        { employeeId: "507f1f77bcf86cd799439011", amount: "1000.00", paidAt: "2026-12-09" },
        admin
      )
    ).rejects.toThrow(/not found/i);
  });
});

describe("getSalaryConfigDefaultAmount", () => {
  it("returns the fixed amount for a FIXED employee", () => {
    const employee = { salaryType: "FIXED", fixedSalaryAmountMinor: 300000 };
    expect(getSalaryConfigDefaultAmount(employee)).toBe(300000);
  });

  it("returns null for a VARIABLE employee", async () => {
    const employee = { salaryType: "VARIABLE", fixedSalaryAmountMinor: undefined };
    expect(getSalaryConfigDefaultAmount(employee)).toBeNull();
  });
});
