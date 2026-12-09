import { z } from "zod";
import { ALL_BOOKING_STATUSES } from "@/constants/statuses";
import { ALL_SERVICE_NAMES } from "@/constants/services";

export const createBookingSchema = z.object({
  customerName: z.string().trim().min(2, "Customer name is required").max(200, "Name is too long"),
  customerPhone: z.string().trim().min(5, "Phone number is required").max(30, "Phone number is too long"),
  addressLine1: z.string().trim().min(3, "Service address is required").max(500, "Address is too long"),
  addressCity: z.string().trim().max(200, "City is too long").optional().or(z.literal("")),
  serviceName: z.enum(ALL_SERVICE_NAMES, "Select a valid service type"),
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

export const convertInquiryToBookingSchema = createBookingSchema.omit({
  customerName: true,
  customerPhone: true,
  addressLine1: true,
  addressCity: true,
});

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
