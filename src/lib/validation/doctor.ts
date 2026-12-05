import { z } from "zod";

const uuid = z.uuid("Something went wrong. Reload the page and try again.");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 09:00.");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v));

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export const consultationTypes = ["in_person", "online"] as const;

// --- Appointment lifecycle -------------------------------------------------
export const appointmentStatusSchema = z.object({
  appointmentId: uuid,
  status: z.enum(["confirmed", "checked_in", "completed", "no_show"]),
});

export const doctorCancelSchema = z.object({
  appointmentId: uuid,
  reason: z.string().trim().min(3, "Tell the patient briefly why.").max(500, "Keep the reason under 500 characters."),
});

// --- Availability ----------------------------------------------------------
export const availabilitySchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: time,
    endTime: time,
    slotMinutes: z.coerce
      .number()
      .int()
      .refine((n) => [10, 15, 20, 30, 45, 60].includes(n), "Choose a slot length from the list."),
    consultationType: z.enum(consultationTypes),
    clinicLocationId: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (minutes(v.endTime) <= minutes(v.startTime))
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "The end time must be after the start time." });
    else if (minutes(v.endTime) - minutes(v.startTime) < v.slotMinutes)
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "The block must fit at least one slot." });
    if (v.consultationType === "in_person" && !v.clinicLocationId)
      ctx.addIssue({ code: "custom", path: ["clinicLocationId"], message: "Choose the clinic for in-person visits." });
  });
export type AvailabilityInput = z.input<typeof availabilitySchema>;
export type AvailabilityOutput = z.output<typeof availabilitySchema>;

export const timeOffSchema = z
  .object({
    startDate: z.iso.date("Choose a start date."),
    endDate: z.iso.date("Choose an end date."),
    reason: optionalText(200),
  })
  .refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "The end date can't be before the start." });
export type TimeOffInput = z.input<typeof timeOffSchema>;
export type TimeOffOutput = z.output<typeof timeOffSchema>;

export const idSchema = z.object({ id: uuid });

// --- Consultation ----------------------------------------------------------
export const consultationSchema = z.object({
  appointmentId: uuid,
  diagnosis: z
    .string()
    .trim()
    .min(2, "Enter a working diagnosis.")
    .max(500, "Keep the diagnosis under 500 characters."),
  clinicalNotes: optionalText(5000),
  treatmentPlan: optionalText(2000),
  followUpDate: z.union([z.literal(""), z.iso.date("Enter a valid date.")]).transform((v) => (v === "" ? null : v)),
});
export type ConsultationInput = z.input<typeof consultationSchema>;
export type ConsultationOutput = z.output<typeof consultationSchema>;

// --- Prescriptions ---------------------------------------------------------
export const prescriptionHeaderSchema = z.object({
  prescriptionId: uuid,
  diagnosis: optionalText(500),
  instructions: optionalText(1000),
});
export type PrescriptionHeaderInput = z.input<typeof prescriptionHeaderSchema>;
export type PrescriptionHeaderOutput = z.output<typeof prescriptionHeaderSchema>;

const req = (label: string, max: number) =>
  z.string().trim().min(1, `Enter the ${label}.`).max(max, `Keep this under ${max} characters.`);

export const prescriptionItemSchema = z.object({
  prescriptionId: uuid,
  medicineName: req("medicine", 160),
  dosage: req("dose", 80),
  frequency: req("frequency", 80),
  route: req("route", 40),
  duration: req("duration", 80),
  instructions: optionalText(300),
});
export type PrescriptionItemInput = z.input<typeof prescriptionItemSchema>;
export type PrescriptionItemOutput = z.output<typeof prescriptionItemSchema>;

// --- Profile ---------------------------------------------------------------
export const doctorProfileSchema = z.object({
  biography: optionalText(2000),
  languages: z
    .string()
    .trim()
    .max(200, "Keep this under 200 characters.")
    .transform((v) =>
      [
        ...new Set(
          v
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean),
        ),
      ].slice(0, 8),
    )
    .refine((l) => l.length > 0, "List at least one language."),
  consultationFee: z.coerce
    .number("Enter the fee in rupees.")
    .int("Use whole rupees.")
    .min(0, "The fee can't be negative.")
    .max(100000, "That fee looks too high."),
  consultationTypes: z.array(z.enum(consultationTypes)).min(1, "Offer at least one visit type."),
  subSpecialization: optionalText(120),
});
export type DoctorProfileInput = z.input<typeof doctorProfileSchema>;
export type DoctorProfileOutput = z.output<typeof doctorProfileSchema>;

// --- Admin -----------------------------------------------------------------
export const rejectApplicationSchema = z.object({
  applicationId: uuid,
  reason: z
    .string()
    .trim()
    .min(10, "Give the applicant a clear reason (at least 10 characters).")
    .max(500, "Keep the reason under 500 characters."),
});

export const publicationSchema = z.object({
  doctorId: uuid,
  status: z.enum(["published", "unpublished"]),
});
