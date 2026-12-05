import { z } from "zod";

export const bookingSchema = z.object({
  doctorId: z.uuid(),
  doctorSlug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  startsAt: z.iso.datetime({ offset: true }),
  type: z.enum(["in_person", "online"]),
  reason: z.string().trim().max(500, "Keep the reason under 500 characters").optional(),
});
export type BookingInput = z.input<typeof bookingSchema>;

export const cancelSchema = z.object({
  appointmentId: z.uuid(),
  reason: z.string().trim().min(3, "Tell us briefly why you're cancelling").max(500),
});

export const rescheduleSchema = z.object({
  appointmentId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
});
