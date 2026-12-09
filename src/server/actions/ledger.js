"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import {
  addPaymentSchema,
  addChargeSchema,
  addAdjustmentSchema,
  recordRefundSchema,
  reverseTransactionSchema,
} from "@/lib/validation/ledger";
import {
  addPayment,
  addCharge,
  addAdjustment,
  recordRefund,
  reverseTransaction,
} from "@/server/services/ledgerService";
import { checkSensitiveActionRateLimit } from "@/server/services/rateLimitService";

const RATE_LIMIT_ERROR = "Too many requests. Please wait a few minutes and try again.";

function revalidateJobReport(jobReportId, customerKey) {
  revalidatePath(`/daily-reports/${jobReportId}`);
  revalidatePath("/ledger");
  if (customerKey) {
    revalidatePath(`/ledger/${customerKey}`);
  }
  revalidatePath("/dashboard");
}

export async function addPaymentAction(jobReportId, customerKey, _prevState, formData) {
  const actor = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("addPayment", actor.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const submittedFields = {
    amount: formData.get("amount") ?? undefined,
    paymentMethod: formData.get("paymentMethod") || undefined,
    reference: formData.get("reference") ?? undefined,
    note: formData.get("note") ?? undefined,
  };

  const validatedFields = addPaymentSchema.safeParse(submittedFields);
  if (!validatedFields.success) {
    return {
      error: validatedFields.error.issues[0]?.message ?? "Invalid input.",
      fields: submittedFields,
    };
  }

  try {
    await addPayment(jobReportId, validatedFields.data, actor);
  } catch (error) {
    return { error: error.message || "Could not add payment.", fields: submittedFields };
  }

  revalidateJobReport(jobReportId, customerKey);
  return { success: true };
}

export async function addChargeAction(jobReportId, customerKey, _prevState, formData) {
  const actor = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("addCharge", actor.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const submittedFields = {
    amount: formData.get("amount") ?? undefined,
    description: formData.get("description") ?? undefined,
  };

  const validatedFields = addChargeSchema.safeParse(submittedFields);
  if (!validatedFields.success) {
    return {
      error: validatedFields.error.issues[0]?.message ?? "Invalid input.",
      fields: submittedFields,
    };
  }

  try {
    await addCharge(jobReportId, validatedFields.data, actor);
  } catch (error) {
    return { error: error.message || "Could not add charge.", fields: submittedFields };
  }

  revalidateJobReport(jobReportId, customerKey);
  return { success: true };
}

export async function addAdjustmentAction(jobReportId, customerKey, _prevState, formData) {
  const actor = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("addAdjustment", actor.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const validatedFields = addAdjustmentSchema.safeParse({
    newBilledAmount: formData.get("newBilledAmount"),
    reason: formData.get("reason"),
  });
  if (!validatedFields.success) {
    return { error: validatedFields.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await addAdjustment(jobReportId, validatedFields.data, actor);
  } catch (error) {
    return { error: error.message || "Could not post adjustment." };
  }

  revalidateJobReport(jobReportId, customerKey);
  return { success: true };
}

export async function recordRefundAction(jobReportId, customerKey, _prevState, formData) {
  const actor = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("recordRefund", actor.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const validatedFields = recordRefundSchema.safeParse({
    amount: formData.get("amount"),
    reason: formData.get("reason"),
    reference: formData.get("reference"),
  });
  if (!validatedFields.success) {
    return { error: validatedFields.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await recordRefund(jobReportId, validatedFields.data, actor);
  } catch (error) {
    return { error: error.message || "Could not record refund." };
  }

  revalidateJobReport(jobReportId, customerKey);
  return { success: true };
}

export async function reverseTransactionAction(transactionId, jobReportId, customerKey, _prevState, formData) {
  const actor = await requireAdmin();

  const rateLimit = await checkSensitiveActionRateLimit("reverseTransaction", actor.id);
  if (!rateLimit.allowed) {
    return { error: RATE_LIMIT_ERROR };
  }

  const validatedFields = reverseTransactionSchema.safeParse({
    reason: formData.get("reason"),
  });
  if (!validatedFields.success) {
    return { error: validatedFields.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await reverseTransaction(transactionId, validatedFields.data, actor);
  } catch (error) {
    return { error: error.message || "Could not reverse transaction." };
  }

  revalidateJobReport(jobReportId, customerKey);
  return { success: true };
}
