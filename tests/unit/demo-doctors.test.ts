import { describe, expect, it } from "vitest";
import { COUNTRY_PLAN, ILLUSTRATIVE_SOURCE } from "@/lib/demo/catalog";
import { DEMO_SEED, generateDemoDoctors } from "@/lib/demo/generate-doctors";
import { toCompact } from "@/lib/demo/seed-payload";
import { SPECIALIZATIONS } from "@/lib/catalog/specializations";

const doctors = generateDemoDoctors();

describe("synthetic doctor generator", () => {
  it("is deterministic for the fixed seed", () => {
    expect(JSON.stringify(generateDemoDoctors(DEMO_SEED))).toBe(JSON.stringify(doctors));
  });

  it("produces exactly 100 doctors with unique seed keys, slugs and names", () => {
    expect(doctors).toHaveLength(100);
    expect(new Set(doctors.map((d) => d.seedKey)).size).toBe(100);
    expect(new Set(doctors.map((d) => d.slug)).size).toBe(100);
    expect(new Set(doctors.map((d) => d.fullName)).size).toBe(100);
    for (const d of doctors) expect(d.seedKey).toMatch(/^demo-doctor-\d{3}$/);
  });

  it("follows the training-country distribution from the brief", () => {
    for (const plan of COUNTRY_PLAN) {
      expect(doctors.filter((d) => d.trainingCountry === plan.country)).toHaveLength(plan.count);
    }
  });

  it("covers all 20 specialties, five doctors each", () => {
    for (const s of SPECIALIZATIONS) {
      expect(doctors.filter((d) => d.primarySpecialty === s.slug)).toHaveLength(5);
    }
  });

  it("gives every doctor availability in Islamabad or Rawalpindi", () => {
    for (const d of doctors) {
      expect(d.availability.length).toBeGreaterThan(0);
      expect(["Islamabad", "Rawalpindi"]).toContain(d.city);
      for (const a of d.availability) {
        expect(a.dayOfWeek).toBeGreaterThanOrEqual(0);
        expect(a.dayOfWeek).toBeLessThanOrEqual(6);
        expect(a.end > a.start).toBe(true);
        if (a.type === "in_person") expect(a.clinicSlug).toMatch(/-demo$/);
        else expect(a.clinicSlug).toBeNull();
        expect(d.consultationTypes).toContain(a.type);
      }
    }
  });

  it("varies fees, experience and ratings within sensible bounds", () => {
    const fees = new Set(doctors.map((d) => d.consultationFee));
    expect(fees.size).toBeGreaterThan(8);
    for (const d of doctors) {
      expect(d.consultationFee % 500).toBe(0);
      expect(d.consultationFee).toBeGreaterThanOrEqual(1500);
      expect(d.consultationFee).toBeLessThanOrEqual(9000);
      expect(d.experienceYears).toBeGreaterThanOrEqual(3);
      expect(d.experienceYears).toBeLessThanOrEqual(32);
      expect(d.demoRating).toBeGreaterThanOrEqual(3.6);
      expect(d.demoRating).toBeLessThanOrEqual(4.9);
    }
    expect(new Set(doctors.map((d) => d.biography)).size).toBe(100);
  });

  it("only uses clearly fictional institutions and labels qualifications illustrative", () => {
    for (const d of doctors) {
      for (const q of d.qualifications) {
        expect(q.institution).toContain("Demonstration");
        expect(q.qualification).toMatch(/\(illustrative\)$/);
      }
    }
  });

  it("labels every outcome statistic as illustrative and keeps counts consistent", () => {
    const procedures = doctors.flatMap((d) => d.procedures);
    expect(procedures.length).toBeGreaterThan(20);
    for (const p of procedures) {
      expect(p.source).toBe(ILLUSTRATIVE_SOURCE);
      expect(p.successfulOutcomes).toBeLessThanOrEqual(p.totalCases);
      expect(p.totalCases).toBeGreaterThan(0);
      expect(p.outcomeDefinition).toMatch(/illustrative definition/);
    }
  });

  it("serialises to the compact seed format in field order", () => {
    const c = toCompact(doctors[0]!);
    expect(c[0]).toBe(doctors[0]!.seedKey);
    expect(c[4]).toBe(doctors[0]!.primarySpecialty);
    expect(c).toHaveLength(19);
  });
});
