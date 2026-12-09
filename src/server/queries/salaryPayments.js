import "server-only";
import { connectToDatabase } from "@/lib/db/mongoose";
import SalaryPayment from "@/models/SalaryPayment";
import { paginate } from "@/lib/pagination";

function serializeSalaryPayment(payment) {
  return {
    id: payment._id.toString(),
    paymentNumber: payment.paymentNumber,
    employeeId: payment.employeeId.toString(),
    employeeName: payment.employeeSnapshot?.name ?? "Unknown",
    amountMinor: payment.amountMinor,
    currencyCode: payment.currencyCode,
    paidAt: payment.paidAt,
    recordedByName: payment.recordedBy?.name ?? "Unknown",
    note: payment.note ?? null,
  };
}

export async function listSalaryPaymentsForActor({ employeeId, startDate, endDate, page, pageSize }) {
  await connectToDatabase();

  const query = {};
  if (employeeId) query.employeeId = employeeId;
  if (startDate || endDate) {
    query.paidAt = {};
    if (startDate) query.paidAt.$gte = startDate;
    if (endDate) query.paidAt.$lte = endDate;
  }

  const { items, totalCount, totalPages } = await paginate(SalaryPayment, query, {
    sort: { paidAt: -1 },
    skip: (page - 1) * pageSize,
    limit: pageSize,
    populate: [["recordedBy", "name"]],
  });

  return { entries: items.map(serializeSalaryPayment), totalCount, totalPages };
}

export async function getSalaryHistoryForEmployee(employeeId, limit = 20) {
  await connectToDatabase();

  const payments = await SalaryPayment.find({ employeeId })
    .sort({ paidAt: -1 })
    .limit(limit)
    .populate("recordedBy", "name")
    .lean();

  return payments.map(serializeSalaryPayment);
}
