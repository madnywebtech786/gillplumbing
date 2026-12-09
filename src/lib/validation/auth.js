import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(200, "Email is too long").email("Enter a valid email address"),
  // Upper bound matches createEmployeeSchema's (bcrypt truncates at 72
  // bytes - see src/lib/validation/employee.js) so a password longer than
  // what could ever have been set is rejected with a clear message
  // instead of silently failing bcrypt.compare's own truncated comparison.
  password: z.string().min(1, "Password is required").max(72, "Password must be 72 characters or fewer"),
});
