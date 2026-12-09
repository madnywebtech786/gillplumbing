"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { createEmployeeSchema, updateEmployeeSchema } from "@/lib/validation/employee";
import {
  createEmployee,
  setEmployeeActiveStatus,
  updateEmployeeProfile,
} from "@/server/services/employeeService";
import { checkSensitiveActionRateLimit } from "@/server/services/rateLimitService";

const RATE_LIMIT_ERROR = "Too many requests. Please wait a few minutes and try again.";

export async function createEmployeeAction(_prevState, formData) {
  const admin = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("createEmployee", admin.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const validatedFields = createEmployeeSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
  });

  if (!validatedFields.success) {
    return { error: validatedFields.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await createEmployee({ ...validatedFields.data, createdBy: admin.id }, admin);
  } catch (error) {
    return { error: error.message || "Could not create employee." };
  }

  revalidatePath("/employees");
  redirect("/employees");
}

export async function deactivateEmployeeAction(employeeId) {
  const admin = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("employeeStatus", admin.id);
  if (!rateLimit.allowed) {
    throw new Error(RATE_LIMIT_ERROR);
  }

  await setEmployeeActiveStatus(employeeId, false, admin);
  revalidatePath("/employees");
  revalidatePath(`/employees/${employeeId}`);
}

export async function reactivateEmployeeAction(employeeId) {
  const admin = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("employeeStatus", admin.id);
  if (!rateLimit.allowed) {
    throw new Error(RATE_LIMIT_ERROR);
  }

  await setEmployeeActiveStatus(employeeId, true, admin);
  revalidatePath("/employees");
  revalidatePath(`/employees/${employeeId}`);
}

export async function updateEmployeeAction(employeeId, _prevState, formData) {
  const admin = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("updateEmployee", admin.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const submittedFields = {
    name: formData.get("name"),
    phone: formData.get("phone"),
    salaryType: formData.get("salaryType"),
    fixedSalaryAmount: formData.get("fixedSalaryAmount"),
  };

  const validatedFields = updateEmployeeSchema.safeParse(submittedFields);
  if (!validatedFields.success) {
    return { error: validatedFields.error.issues[0]?.message ?? "Invalid input.", fields: submittedFields };
  }

  await updateEmployeeProfile(employeeId, validatedFields.data, admin);
  revalidatePath("/employees");
  revalidatePath(`/employees/${employeeId}`);
  redirect(`/employees/${employeeId}`);
}
