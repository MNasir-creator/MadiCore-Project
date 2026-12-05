/**
 * Compact wire format for the demo-doctor seed. The database function
 * private.seed_demo_doctors() expands it (slug, display name, clinic, labels).
 * Keep the field order in sync with the *_demo_doctor_seed_functions.sql migration.
 */
import type { DemoDoctor } from "./generate-doctors.ts";

export type CompactDoctor = [
  seedKey: string,
  fullName: string,
  title: string,
  subSpecialization: string,
  primarySpecialty: string,
  secondarySpecialty: string | null,
  experienceYears: number,
  trainingCountry: string,
  trainingInstitution: string,
  qualifications: [qualification: string, institution: string, year: number][],
  biography: string,
  languages: string[],
  fee: number,
  types: string[],
  city: string,
  availability: [day: number, start: string, end: string, slot: number, type: string][],
  rating: number,
  reviews: number,
  procedures: [name: string, total: number, successful: number, outcomeDefinition: string][],
];

export function toCompact(d: DemoDoctor): CompactDoctor {
  return [
    d.seedKey,
    d.fullName,
    d.professionalTitle,
    d.subSpecialization,
    d.primarySpecialty,
    d.secondarySpecialty,
    d.experienceYears,
    d.trainingCountry,
    d.trainingInstitution,
    d.qualifications.map((q) => [q.qualification, q.institution, q.year]),
    d.biography,
    d.languages,
    d.consultationFee,
    d.consultationTypes,
    d.city,
    d.availability.map((a) => [a.dayOfWeek, a.start, a.end, a.slotMinutes, a.type]),
    d.demoRating,
    d.demoReviewCount,
    d.procedures.map((p) => [p.name, p.totalCases, p.successfulOutcomes, p.outcomeDefinition]),
  ];
}
