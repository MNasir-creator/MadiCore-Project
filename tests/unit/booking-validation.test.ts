import { describe, expect, it } from "vitest";
import { bookingSchema, cancelSchema } from "@/lib/validation/booking";
import { patientProfileSchema } from "@/lib/validation/profile";
import { friendlyDbError } from "@/lib/actions/db-errors";

const uuid = "32265177-fa5f-457d-bc17-796f596b82d3";

describe("bookingSchema", () => {
  it("accepts a valid booking with an ISO time and offset", () => {
    const r = bookingSchema.safeParse({
      doctorId: uuid,
      doctorSlug: "kamran-malik-005",
      startsAt: "2026-12-18T05:00:00+00:00",
      type: "in_person",
    });
    expect(r.success).toBe(true);
  });
  it.each([
    { doctorId: "not-a-uuid" },
    { doctorSlug: "../../etc" },
    { startsAt: "tomorrow at 10" },
    { type: "home_visit" },
  ])("rejects %o", (patch) => {
    const base = {
      doctorId: uuid,
      doctorSlug: "kamran-malik-005",
      startsAt: "2026-12-18T05:00:00+00:00",
      type: "online",
    };
    expect(bookingSchema.safeParse({ ...base, ...patch }).success).toBe(false);
  });
  it("needs a short reason to cancel", () => {
    expect(cancelSchema.safeParse({ appointmentId: uuid, reason: "" }).success).toBe(false);
    expect(cancelSchema.safeParse({ appointmentId: uuid, reason: "Feeling better" }).success).toBe(true);
  });
});

describe("patientProfileSchema", () => {
  const base = {
    fullName: "Esha Test",
    phone: "",
    dateOfBirth: "",
    gender: "",
    address: "",
    city: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    allergies: "",
    medicalHistory: "",
    emailEnabled: true,
    smsEnabled: false,
  } as const;
  it("turns blank optional fields into null and normalises phones", () => {
    const out = patientProfileSchema.parse({ ...base, phone: "0300 1234567", allergies: "  " });
    expect(out.phone).toBe("+923001234567");
    expect(out.allergies).toBeNull();
    expect(out.dateOfBirth).toBeNull();
    expect(out.gender).toBeNull();
  });
  it("rejects invalid phone numbers and future birth dates", () => {
    expect(patientProfileSchema.safeParse({ ...base, emergencyContactPhone: "12345" }).success).toBe(false);
    expect(patientProfileSchema.safeParse({ ...base, dateOfBirth: "2999-01-01" }).success).toBe(false);
  });
});

describe("friendlyDbError", () => {
  it("passes through our patient-safe database messages", () => {
    expect(friendlyDbError({ code: "23P01", message: "Sorry, that time was just booked" }, "fallback")).toMatch(
      /just booked/,
    );
  });
  it("hides unexpected database errors", () => {
    expect(friendlyDbError({ code: "42P01", message: 'relation "x" does not exist' }, "fallback")).toBe("fallback");
  });
});
