import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  availabilitySchema,
  consultationSchema,
  doctorProfileSchema,
  prescriptionItemSchema,
  rejectApplicationSchema,
  timeOffSchema,
} from "@/lib/validation/doctor";
import { pdfSafe, renderPrescriptionPdf } from "@/lib/pdf/prescription";
import { addDays, karachiMidnight } from "@/services/doctors/portal";

const uuid = "32265177-fa5f-457d-bc17-796f596b82d3";

describe("availabilitySchema", () => {
  const base = {
    dayOfWeek: "1",
    startTime: "09:00",
    endTime: "12:00",
    slotMinutes: "20",
    consultationType: "in_person",
    clinicLocationId: uuid,
  };
  it("accepts a valid block and coerces numbers", () => {
    const r = availabilitySchema.safeParse(base);
    expect(r.success && r.data.dayOfWeek === 1 && r.data.slotMinutes === 20).toBe(true);
  });
  it("rejects an end before the start", () => {
    const r = availabilitySchema.safeParse({ ...base, endTime: "08:00" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["endTime"]);
  });
  it("rejects a block shorter than one slot", () => {
    expect(availabilitySchema.safeParse({ ...base, endTime: "09:10" }).success).toBe(false);
  });
  it("requires a clinic for in-person hours but not online", () => {
    expect(availabilitySchema.safeParse({ ...base, clinicLocationId: "" }).success).toBe(false);
    expect(availabilitySchema.safeParse({ ...base, consultationType: "online", clinicLocationId: "" }).success).toBe(
      true,
    );
  });
  it("rejects odd slot lengths and invalid times", () => {
    expect(availabilitySchema.safeParse({ ...base, slotMinutes: "7" }).success).toBe(false);
    expect(availabilitySchema.safeParse({ ...base, startTime: "25:00" }).success).toBe(false);
  });
});

describe("timeOffSchema", () => {
  it("accepts a range and rejects a reversed one", () => {
    expect(timeOffSchema.safeParse({ startDate: "2026-12-20", endDate: "2026-12-22", reason: "" }).success).toBe(true);
    expect(timeOffSchema.safeParse({ startDate: "2026-12-22", endDate: "2026-12-20", reason: "" }).success).toBe(false);
  });
});

describe("consultation and prescription schemas", () => {
  it("needs a diagnosis and turns blanks into null", () => {
    expect(
      consultationSchema.safeParse({
        appointmentId: uuid,
        diagnosis: "",
        clinicalNotes: "",
        treatmentPlan: "",
        followUpDate: "",
      }).success,
    ).toBe(false);
    const r = consultationSchema.safeParse({
      appointmentId: uuid,
      diagnosis: "Migraine",
      clinicalNotes: " ",
      treatmentPlan: "",
      followUpDate: "",
    });
    expect(r.success && r.data.clinicalNotes === null && r.data.followUpDate === null).toBe(true);
  });
  it("requires every part of a medicine line", () => {
    const item = {
      prescriptionId: uuid,
      medicineName: "Cetirizine 10 mg",
      dosage: "1 tablet",
      frequency: "Once daily",
      route: "Oral",
      duration: "14 days",
      instructions: "",
    };
    expect(prescriptionItemSchema.safeParse(item).success).toBe(true);
    expect(prescriptionItemSchema.safeParse({ ...item, dosage: " " }).success).toBe(false);
  });
});

describe("doctorProfileSchema", () => {
  it("splits and de-duplicates languages", () => {
    const r = doctorProfileSchema.safeParse({
      biography: "",
      languages: "Urdu, English, Urdu, ",
      consultationFee: "2500",
      consultationTypes: ["in_person"],
      subSpecialization: "",
    });
    expect(r.success && r.data.languages).toEqual(["Urdu", "English"]);
  });
  it("needs a visit type and a sensible fee", () => {
    const base = {
      biography: "",
      languages: "Urdu",
      consultationFee: "2500",
      consultationTypes: ["online"],
      subSpecialization: "",
    };
    expect(doctorProfileSchema.safeParse({ ...base, consultationTypes: [] }).success).toBe(false);
    expect(doctorProfileSchema.safeParse({ ...base, consultationFee: "-5" }).success).toBe(false);
    expect(doctorProfileSchema.safeParse({ ...base, consultationFee: "abc" }).success).toBe(false);
  });
});

describe("rejectApplicationSchema", () => {
  it("requires a clear reason", () => {
    expect(rejectApplicationSchema.safeParse({ applicationId: uuid, reason: "no" }).success).toBe(false);
    expect(
      rejectApplicationSchema.safeParse({ applicationId: uuid, reason: "Licence number could not be verified." })
        .success,
    ).toBe(true);
  });
});

describe("clinic date helpers", () => {
  it("treats Karachi midnight as 19:00 UTC the day before", () => {
    expect(karachiMidnight("2026-12-07").toISOString()).toBe("2026-12-06T19:00:00.000Z");
  });
  it("adds days across month ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("prescription PDF", () => {
  it("replaces characters the standard fonts can't draw", () => {
    expect(pdfSafe("Dr “Ali” – ٹیسٹ")).toBe('Dr "Ali" - ????');
  });
  it("renders a valid PDF, including non-Latin text and long lines", async () => {
    const bytes = await renderPrescriptionPdf({
      number: "RX-202612-000001",
      status: "finalized",
      finalizedAt: "2026-12-05T10:00:00Z",
      patientName: "عائشہ Khan",
      patientAge: 34,
      patientGender: "female",
      doctorName: "Dr Workflow",
      doctorTitle: "Consultant Physician",
      diagnosis: "Seasonal allergic rhinitis",
      instructions: "x".repeat(400),
      items: Array.from({ length: 30 }, (_, i) => ({
        medicine: `Medicine ${i}`,
        dosage: "10 mg",
        frequency: "Once daily",
        route: "Oral",
        duration: "14 days",
        instructions: i % 2 ? "After meals" : null,
      })),
    });
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(2000);
  });
});
