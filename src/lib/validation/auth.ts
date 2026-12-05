import { z } from "zod";
import { email, fullName, newPassword, pkPhone } from "./common";

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});
export type LoginInput = z.infer<typeof loginSchema>;

const isoDate = z.iso.date({ message: "Enter your date of birth" });

export const patientRegistrationSchema = z
  .object({
    fullName,
    email,
    phone: pkPhone,
    dateOfBirth: isoDate.refine(
      (v) => {
        const d = new Date(`${v}T00:00:00Z`);
        const now = new Date();
        const years = (now.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
        return years >= 0 && years <= 120;
      },
      { message: "Date of birth must be in the past and realistic" },
    ),
    gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).optional(),
    password: newPassword,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { error: "Accept the terms and privacy policy to continue" }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });
export type PatientRegistrationInput = z.input<typeof patientRegistrationSchema>;

export const doctorApplicationSchema = z
  .object({
    fullName,
    email,
    phone: pkPhone,
    professionalTitle: z.string().trim().min(2, "Enter your professional title").max(80),
    specialization: z.string().min(1, "Choose your specialisation"),
    qualifications: z.string().trim().min(2, "List your qualifications").max(600),
    institution: z.string().trim().min(2, "Enter the institution where you trained").max(160),
    trainingCountry: z.string().trim().min(2, "Enter your training country").max(80),
    practiceCountry: z.string().trim().min(2, "Enter your practice country").max(80),
    experienceYears: z.coerce
      .number({ error: "Enter years of experience" })
      .int("Use whole years")
      .min(0, "Experience can't be negative")
      .max(60, "Enter 60 years or fewer"),
    licenseNumber: z.string().trim().min(3, "Enter your PMDC or other licence number").max(60),
    password: newPassword,
    confirmPassword: z.string(),
    attest: z.literal(true, { error: "Confirm the information is accurate" }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });
export type DoctorApplicationInput = z.input<typeof doctorApplicationSchema>;

export const passwordResetRequestSchema = z.object({ email });

/** Allowed credential upload types and size (enforced again by Storage policy in Phase 2). */
export const CREDENTIAL_UPLOAD = {
  maxBytes: 5 * 1024 * 1024,
  mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
} as const;
