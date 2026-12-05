import { z } from "zod";
import { email, fullName } from "./common";

export const contactSchema = z.object({
  name: fullName,
  email,
  topic: z.enum(["appointments", "billing", "doctor_application", "technical", "other"]),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters)")
    .max(2000, "Keep your message under 2,000 characters"),
});
export type ContactInput = z.input<typeof contactSchema>;
