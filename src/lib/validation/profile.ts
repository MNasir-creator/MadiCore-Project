import { z } from "zod";
import { fullName } from "./common";

const optionalPkPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => v === "" || /^(\+92|0092|0)3\d{9}$/.test(v), {
    message: "Enter a Pakistani mobile number, for example 0300 1234567",
  })
  .transform((v) => (v === "" ? null : v.replace(/^(0092|0)/, "+92")));

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v));

export const patientProfileSchema = z.object({
  fullName,
  phone: optionalPkPhone,
  dateOfBirth: z
    .string()
    .trim()
    .refine(
      (v) =>
        v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v <= new Date().toISOString().slice(0, 10) && v > "1900-01-01"),
      {
        message: "Enter a real date of birth",
      },
    )
    .transform((v) => (v === "" ? null : v)),
  gender: z.enum(["", "female", "male", "other", "prefer_not_to_say"]).transform((v) => (v === "" ? null : v)),
  address: optionalText(300, "Address"),
  city: optionalText(80, "City"),
  emergencyContactName: optionalText(120, "Emergency contact name"),
  emergencyContactPhone: optionalPkPhone,
  allergies: optionalText(1000, "Allergies"),
  medicalHistory: optionalText(4000, "Medical history"),
  emailEnabled: z.boolean(),
  smsEnabled: z.boolean(),
});
export type PatientProfileInput = z.input<typeof patientProfileSchema>;
export type PatientProfileOutput = z.output<typeof patientProfileSchema>;
