import { z } from "zod";
import { ALL_BOOKING_STATUSES } from "@/constants/statuses";
import { ALL_SERVICE_NAMES, OTHER_SERVICE_VALUE } from "@/constants/services";

// The dropdown stays enum-constrained to the real catalog plus the "Other"
// sentinel (so a malformed POST can't inject an arbitrary serviceName by
// skipping the dropdown entirely) while serviceNameOther carries the
// employee's free text when "Other" was picked. superRefine enforces that
// text is present exactly when needed, and the final transform resolves
// both fields down to the single string every other layer (service,
// model, snapshot, PDFs) already expects as serviceName - no other file
// needs to know this dropdown has a free-text escape hatch.
const baseBookingServiceFields = {
  serviceName: z.enum([...ALL_SERVICE_NAMES, OTHER_SERVICE_VALUE], "Select a valid service type"),
  serviceNameOther: z.string().trim().max(200, "Service name is too long").optional().or(z.literal("")),
};

function withResolvedServiceName(schema) {
  return schema
    .superRefine((data, ctx) => {
      if (data.serviceName === OTHER_SERVICE_VALUE && !data.serviceNameOther) {
        ctx.addIssue({
          code: "custom",
          message: "Enter the service you performed",
          path: ["serviceNameOther"],
        });
      }
    })
    .transform((data) => {
      const { serviceNameOther, ...rest } = data;
      return {
        ...rest,
        serviceName: data.serviceName === OTHER_SERVICE_VALUE ? serviceNameOther : data.serviceName,
      };
    });
}

// Plain (unwrapped) object schema, kept separate so convertInquiryToBooking-
// Schema below can still use .omit() - that method disappears once
// withResolvedServiceName's .transform() is applied (Zod only exposes
// .omit()/.pick() on a plain ZodObject, not on the effects wrapper a
// transform produces).
const rawCreateBookingSchema = z.object({
  customerName: z.string().trim().min(2, "Customer name is required").max(200, "Name is too long"),
  customerPhone: z.string().trim().min(5, "Phone number is required").max(30, "Phone number is too long"),
  addressLine1: z.string().trim().min(3, "Service address is required").max(500, "Address is too long"),
  addressCity: z.string().trim().max(200, "City is too long").optional().or(z.literal("")),
  ...baseBookingServiceFields,
  serviceDescription: z.string().trim().max(5000, "Service description is too long").optional().or(z.literal("")),
  scheduledDate: z.string().trim().min(1, "Date is required"),
  scheduledTime: z.string().trim().min(1, "Time is required"),
  expectedDurationMinutes: z.coerce.number().int().min(15).max(600).optional(),
  assignedEmployeeIds: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((value) => {
      if (!value) return [];
      return Array.isArray(value) ? value : [value];
    }),
  internalNotes: z.string().trim().max(5000, "Internal notes are too long").optional().or(z.literal("")),
});

export const createBookingSchema = withResolvedServiceName(rawCreateBookingSchema);

export const convertInquiryToBookingSchema = withResolvedServiceName(
  rawCreateBookingSchema.omit({
    customerName: true,
    customerPhone: true,
    addressLine1: true,
    addressCity: true,
  })
);

export const rescheduleBookingSchema = z.object({
  scheduledDate: z.string().trim().min(1, "Date is required"),
  scheduledTime: z.string().trim().min(1, "Time is required"),
});

export const cancelBookingSchema = z.object({
  cancelReason: z.string().trim().min(3, "A reason is required to cancel a booking").max(500, "Reason is too long"),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(ALL_BOOKING_STATUSES),
});

export const assignEmployeesSchema = z.object({
  assignedEmployeeIds: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((value) => {
      if (!value) return [];
      return Array.isArray(value) ? value : [value];
    }),
});
