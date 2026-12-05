import { z } from "zod";

/** Pakistani mobile numbers: 03XXXXXXXXX or +923XXXXXXXXX (spaces/dashes allowed). */
export const pkPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => /^(\+92|0092|0)3\d{9}$/.test(v), {
    message: "Enter a Pakistani mobile number, for example 0300 1234567",
  })
  .transform((v) => v.replace(/^(0092|0)/, "+92"));

export const fullName = z
  .string()
  .trim()
  .min(2, "Enter your full name")
  .max(120, "Name must be 120 characters or fewer");

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address").max(254, "Email is too long"));

/** NIST 800-63B style: length over composition rules, with a sensible upper bound. */
export const newPassword = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use 128 characters or fewer")
  .refine((v) => !/^\s|\s$/.test(v), "Password can't start or end with a space");
