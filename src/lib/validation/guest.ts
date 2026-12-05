import { z } from "zod";
import { email, fullName, newPassword, pkPhone } from "./common";
import { bookingSchema } from "./booking";

/** Booking without an account: a name and a Pakistani mobile number are enough. */
export const guestBookingSchema = bookingSchema.extend({
  fullName,
  phone: pkPhone,
});

/** A guest adds an email and password to keep their account and history. */
export const createLoginSchema = z
  .object({ email, password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match" });
export type CreateLoginInput = z.input<typeof createLoginSchema>;
