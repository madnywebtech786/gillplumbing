import { z } from "zod";
import { ALL_JOB_REPORT_SOURCES } from "@/constants/statuses";
import { ALL_PAYMENT_METHODS } from "@/constants/payment-methods";
import { ALL_SERVICE_NAMES, OTHER_SERVICE_VALUE } from "@/constants/services";

// Covers both "save as draft" and "create and submit" - draft saves are
// intentionally lenient (spec 7.2: a draft is work-in-progress, not an
// incomplete record), so the fields that are only required on submission
// (workSummary, billedAmount, paymentMethod-when-paid) are enforced in
// jobReportService.submitJobReport, not here.
//
// serviceSnapshot stays enum-constrained to the real catalog plus the
// "Other" sentinel (so a malformed POST can't inject an arbitrary
// serviceSnapshot by skipping the dropdown) while serviceSnapshotOther
// carries the employee's free text when "Other" was picked; the final
// .transform() resolves both down to the single serviceSnapshot string
// every other layer already expects, matching booking.js's same pattern.
export const jobReportSchema = z
  .object({
    source: z.enum(ALL_JOB_REPORT_SOURCES),
    bookingId: z.string().trim().optional().or(z.literal("")),
    customerName: z.string().trim().max(200, "Name is too long").optional().or(z.literal("")),
    customerPhone: z.string().trim().max(30, "Phone number is too long").optional().or(z.literal("")),
    customerEmail: z.string().trim().max(200, "Email is too long").optional().or(z.literal("")),
    addressLine1: z.string().trim().max(500, "Address is too long").optional().or(z.literal("")),
    addressCity: z.string().trim().max(200, "City is too long").optional().or(z.literal("")),
    serviceSnapshot: z.enum([...ALL_SERVICE_NAMES, OTHER_SERVICE_VALUE], "Select a valid service"),
    serviceSnapshotOther: z.string().trim().max(200, "Service name is too long").optional().or(z.literal("")),
    workDate: z.string().trim().min(1, "Work date is required"),
    workSummary: z.string().trim().max(5000, "Work summary is too long").optional().or(z.literal("")),
    internalNotes: z.string().trim().max(5000, "Internal notes are too long").optional().or(z.literal("")),
    billedAmount: z.string().trim().optional().or(z.literal("")),
    amountReceived: z.string().trim().optional().or(z.literal("")),
    paymentMethod: z.enum(ALL_PAYMENT_METHODS).optional().or(z.literal("")),
    paymentReference: z.string().trim().max(500, "Payment reference is too long").optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.source === "BOOKING" && !data.bookingId) {
      ctx.addIssue({
        code: "custom",
        message: "Select a booking",
        path: ["bookingId"],
      });
    }
    if (data.source === "MANUAL") {
      if (data.bookingId) {
        ctx.addIssue({
          code: "custom",
          message: "A manual job report cannot be linked to a booking",
          path: ["bookingId"],
        });
      }
      if (!data.customerName) {
        ctx.addIssue({
          code: "custom",
          message: "Customer name is required for a manual job",
          path: ["customerName"],
        });
      }
    }
    if (data.serviceSnapshot === OTHER_SERVICE_VALUE && !data.serviceSnapshotOther) {
      ctx.addIssue({
        code: "custom",
        message: "Enter the service performed",
        path: ["serviceSnapshotOther"],
      });
    }
  })
  .transform((data) => {
    const { serviceSnapshotOther, ...rest } = data;
    return {
      ...rest,
      serviceSnapshot: data.serviceSnapshot === OTHER_SERVICE_VALUE ? serviceSnapshotOther : data.serviceSnapshot,
    };
  });

export const voidJobReportSchema = z.object({
  voidReason: z.string().trim().min(3, "A reason is required to void a report").max(500, "Reason is too long"),
});
