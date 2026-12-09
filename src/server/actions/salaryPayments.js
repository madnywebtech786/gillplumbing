"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { recordSalaryPaymentSchema } from "@/lib/validation/salary";
import { recordSalaryPayment } from "@/server/services/salaryService";
import { checkSensitiveActionRateLimit } from "@/server/services/rateLimitService";

const RATE_LIMIT_ERROR = "Too many requests. Please wait a few minutes and try again.";

export async function recordSalaryPaymentAction(_prevState, formData) {
  const admin = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("recordSalaryPayment", admin.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const submittedFields = {
    employeeId: formData.get("employeeId"),
    amount: formData.get("amount"),
    paidAt: formData.get("paidAt"),
    note: formData.get("note"),
  };

  const validatedFields = recordSalaryPaymentSchema.safeParse(submittedFields);
  if (!validatedFields.success) {
    return { error: validatedFields.error.issues[0]?.message ?? "Invalid input.", fields: submittedFields };
  }

  try {
    await recordSalaryPayment(validatedFields.data, admin);
  } catch (error) {
    return { error: error.message || "Could not record salary payment.", fields: submittedFields };
  }

  revalidatePath("/employees/salaries");
  revalidatePath(`/employees/${validatedFields.data.employeeId}`);
  return { success: true };
}
