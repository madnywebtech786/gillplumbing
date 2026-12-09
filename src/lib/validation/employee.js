import { z } from "zod";

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(200, "Name is too long"),
  email: z.string().trim().toLowerCase().max(200, "Email is too long").email("Enter a valid email address"),
  phone: z.string().trim().max(30, "Phone number is too long").optional().or(z.literal("")),
  // bcrypt (src/lib/auth/password.js) silently truncates at 72 bytes -
  // capping here rather than letting a longer password hash to the same
  // value as its first 72 bytes would.
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be 72 characters or fewer"),
});

export const updateEmployeeSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(200, "Name is too long"),
    phone: z.string().trim().max(30, "Phone number is too long").optional().or(z.literal("")),
    salaryType: z.enum(["FIXED", "VARIABLE"]).optional().default("VARIABLE"),
    fixedSalaryAmount: z.string().trim().optional().or(z.literal("")),
  })
  .refine(
    (data) => data.salaryType !== "FIXED" || (data.fixedSalaryAmount && data.fixedSalaryAmount.length > 0),
    {
      message: "A fixed salary amount is required when salary type is Fixed",
      path: ["fixedSalaryAmount"],
    }
  );
