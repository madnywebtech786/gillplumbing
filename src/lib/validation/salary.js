import { z } from "zod";

export const recordSalaryPaymentSchema = z.object({
  employeeId: z.string().trim().min(1, "An employee is required"),
  amount: z.string().trim().min(1, "Amount is required"),
  paidAt: z.string().trim().min(1, "Date is required"),
  note: z.string().trim().max(500, "Note is too long").optional().or(z.literal("")),
});
