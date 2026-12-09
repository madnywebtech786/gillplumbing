import "server-only";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import User from "@/models/User";
import SalaryPayment from "@/models/SalaryPayment";
import { nextReferenceNumber } from "@/lib/numbering";
import { parseDecimalToMinor } from "@/lib/money";
import { recordAuditEvent } from "@/server/services/auditService";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE } from "@/constants/statuses";
import { BUSINESS_CURRENCY_CODE } from "@/lib/dates/business-time";
import { ROLES } from "@/constants/roles";

// Defense-in-depth, matching ledgerService's precedent for financial
// mutations (src/server/services/ledgerService.js:17-21) - the calling
// Server Action already enforces requireAdmin(), but a salary payment is
// money, so this re-checks the same way addPayment does rather than
// following employeeService's weaker (action-layer-only) precedent.
function assertAdmin(actor) {
  if (actor.role !== ROLES.ADMIN) {
    throw new Error("Forbidden: admin access required");
  }
}

export function getSalaryConfigDefaultAmount(employee) {
  return employee.salaryType === "FIXED" ? (employee.fixedSalaryAmountMinor ?? null) : null;
}

export async function recordSalaryPayment({ employeeId, amount, paidAt, note }, actor) {
  assertAdmin(actor);
  await connectToDatabase();

  const amountMinor = parseDecimalToMinor(amount);
  const paidAtDate = new Date(`${paidAt}T00:00:00Z`);

  const session = await mongoose.startSession();
  let payment;
  try {
    await session.withTransaction(async () => {
      const employee = await User.findOne({ _id: employeeId, role: ROLES.EMPLOYEE }).session(session);
      if (!employee) {
        throw new Error("Employee not found.");
      }

      const paymentNumber = await nextReferenceNumber("salaryPayment", session);
      const [created] = await SalaryPayment.create(
        [
          {
            paymentNumber,
            employeeId: employee._id,
            employeeSnapshot: { name: employee.name, email: employee.email },
            amountMinor,
            currencyCode: BUSINESS_CURRENCY_CODE,
            paidAt: paidAtDate,
            recordedBy: actor.id,
            note: note || undefined,
          },
        ],
        { session }
      );
      payment = created;

      await recordAuditEvent(
        {
          action: AUDIT_ACTION.SALARY_PAYMENT_RECORDED,
          entityType: AUDIT_ENTITY_TYPE.SALARY_PAYMENT,
          entityId: payment._id,
          summary: `Salary payment of ${amountMinor / 100} recorded for ${employee.name}`,
          metadata: { employeeId: employee._id, amountMinor },
        },
        actor,
        session
      );
    });
  } finally {
    await session.endSession();
  }

  return payment;
}
