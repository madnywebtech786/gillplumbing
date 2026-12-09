import { z } from "zod";
import { ALL_INQUIRY_STATUSES } from "@/constants/statuses";

export const createInquirySchema = z.object({
  customerName: z.string().trim().min(2, "Customer name is required").max(200, "Name is too long"),
  customerPhone: z.string().trim().min(5, "Phone number is required").max(30, "Phone number is too long"),
  addressLine1: z.string().trim().min(3, "Service address is required").max(500, "Address is too long"),
  addressCity: z.string().trim().max(200, "City is too long").optional().or(z.literal("")),
  callSummary: z.string().trim().min(5, "Describe the customer's issue").max(5000, "Call summary is too long"),
});

export const updateInquiryStatusSchema = z.object({
  status: z.enum(ALL_INQUIRY_STATUSES),
});

export const closeInquirySchema = z.object({
  closeReason: z.string().trim().min(3, "A reason is required to close an inquiry").max(500, "Reason is too long"),
});
