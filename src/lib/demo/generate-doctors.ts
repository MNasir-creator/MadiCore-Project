/**
 * Deterministic generator for the 100 synthetic MediCore doctors.
 * Same SEED → byte-identical output, so re-running the seed never creates different doctors.
 * Every record is fictional and is stored with is_demo = true.
 */
// Relative .ts imports so Node scripts (scripts/*.mts) can run this file directly.
import { SPECIALIZATIONS } from "../catalog/specializations.ts";
import { createRng, intBetween, pick, shuffle, type Rng } from "../random.ts";
import {
  COUNTRY_PLAN,
  DEMO_CLINIC_BY_CITY,
  EXTRA_LANGUAGES,
  FIRST_NAMES,
  ILLUSTRATIVE_SOURCE,
  INSTITUTIONS,
  LAST_NAMES,
  LOCAL_LANGUAGES,
  PRIMARY_DEGREE,
  SESSION_WINDOWS,
  SPECIALTY_PROFILES,
  type TrainingCountry,
} from "./catalog.ts";

export const DEMO_SEED = 20261205;
export const DEMO_DOCTOR_COUNT = 100;

export type ConsultationType = "in_person" | "online";
export type City = keyof typeof DEMO_CLINIC_BY_CITY;

export interface DemoAvailability {
  dayOfWeek: number; // 0 = Sunday
  start: string;
  end: string;
  slotMinutes: number;
  type: ConsultationType;
  clinicSlug: string | null;
}

export interface DemoQualification {
  qualification: string;
  institution: string;
  country: TrainingCountry;
  year: number;
}

export interface DemoProcedure {
  name: string;
  specialtySlug: string;
  totalCases: number;
  successfulOutcomes: number;
  outcomeDefinition: string;
  reportingStart: string;
  reportingEnd: string;
  source: string;
}

export interface DemoDoctor {
  seedKey: string;
  slug: string;
  fullName: string;
  displayName: string;
  professionalTitle: string;
  subSpecialization: string;
  primarySpecialty: string;
  secondarySpecialty: string | null;
  experienceYears: number;
  trainingCountry: TrainingCountry;
  trainingInstitution: string;
  qualifications: DemoQualification[];
  biography: string;
  languages: string[];
  consultationFee: number;
  consultationTypes: ConsultationType[];
  city: City;
  practiceLocation: string;
  availability: DemoAvailability[];
  demoRating: number;
  demoReviewCount: number;
  procedures: DemoProcedure[];
}

const CURRENT_YEAR = 2026;

/** Lowercase for use mid-sentence, keeping acronyms such as ENT and GI intact. */
const lower = (s: string) => s.toLowerCase().replace(/\b(ent|gi)\b/g, (m) => m.toUpperCase());

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

function seniority(years: number) {
  if (years >= 20) return "Senior Consultant";
  if (years >= 10) return "Consultant";
  if (years >= 5) return "Specialist";
  return "Associate Specialist";
}

function roundTo(n: number, step: number) {
  return Math.round(n / step) * step;
}

/** "the United States", "Pakistan": natural phrasing inside sentences. */
export const countryPhrase = (c: string) =>
  ["United States", "United Kingdom", "Netherlands"].includes(c) ? `the ${c}` : c;

/** "dermatology", "ENT", "medical": the field as it reads in a sentence. */
function fieldName(slug: string) {
  if (slug === "general-medicine") return "medical";
  const name = SPECIALIZATIONS.find((s) => s.slug === slug)?.name ?? slug;
  return name === "ENT" ? name : lower(name);
}

function broadField(slug: string) {
  const field = fieldName(slug);
  return field.startsWith("general") ? field : `general ${field}`;
}

function biography(rng: Rng, d: Omit<DemoDoctor, "biography">): string {
  const profile = SPECIALTY_PROFILES[d.primarySpecialty]!;
  const interests = shuffle(rng, profile.interests).slice(0, 3);
  const openers = [
    `${d.displayName} is ${/^[aeiou]/i.test(d.professionalTitle) ? "an" : "a"} ${lower(d.professionalTitle)} with ${d.experienceYears} years of experience, focusing on ${lower(d.subSpecialization)}.`,
    lower(d.subSpecialization).startsWith("general")
      ? `With ${d.experienceYears} years in practice, ${d.displayName} provides ${lower(d.subSpecialization)} care.`
      : `With ${d.experienceYears} years in practice, ${d.displayName} sees patients for ${lower(d.subSpecialization)} and ${broadField(d.primarySpecialty)} care.`,
    `${d.displayName} has practised for ${d.experienceYears} years and has a particular interest in ${lower(d.subSpecialization)}.`,
  ];
  const training = [
    `Trained in ${countryPhrase(d.trainingCountry)}.`,
    `Completed specialist training in ${countryPhrase(d.trainingCountry)}.`,
    `Postgraduate training was completed in ${countryPhrase(d.trainingCountry)}.`,
  ];
  const approach = [
    "Explains options clearly and involves patients in every decision.",
    "Believes in unhurried consultations and practical follow-up plans.",
    "Works closely with families and the wider clinic team.",
    "Takes a prevention-first approach where possible.",
  ];
  return [
    pick(rng, openers),
    pick(rng, training),
    `Common reasons patients book: ${interests.join(", ")}.`,
    pick(rng, approach),
  ].join(" ");
}

function availability(rng: Rng, types: ConsultationType[], city: City, procedural: boolean): DemoAvailability[] {
  const slotMinutes = procedural ? pick(rng, [20, 30]) : pick(rng, [15, 20, 30]);
  const days = shuffle(rng, [1, 2, 3, 4, 5, 6]);
  const sessions: DemoAvailability[] = [];
  const clinicSlug = DEMO_CLINIC_BY_CITY[city];

  if (types.includes("in_person")) {
    const count = intBetween(rng, 2, 4);
    for (const day of days.slice(0, count)) {
      const [start, end] = pick(rng, SESSION_WINDOWS.slice(0, 3));
      sessions.push({ dayOfWeek: day, start, end, slotMinutes, type: "in_person", clinicSlug });
    }
  }
  if (types.includes("online")) {
    const used = new Set(sessions.map((s) => s.dayOfWeek));
    const free = days.filter((d) => !used.has(d));
    const pool = free.length > 0 ? free : days;
    const count = types.length === 1 ? intBetween(rng, 3, 5) : intBetween(rng, 1, 2);
    for (const day of pool.slice(0, count)) {
      const [start, end] = pick(rng, SESSION_WINDOWS.slice(2));
      sessions.push({
        dayOfWeek: day,
        start,
        end,
        slotMinutes: Math.min(slotMinutes, 20),
        type: "online",
        clinicSlug: null,
      });
    }
  }
  return sessions.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.start.localeCompare(b.start));
}

export function generateDemoDoctors(seed = DEMO_SEED): DemoDoctor[] {
  const rng = createRng(seed);

  // 20 specialties × 5 = 100, shuffled so every country gets a varied mix.
  const specialtySlots = shuffle(
    rng,
    SPECIALIZATIONS.flatMap((s) => Array.from({ length: DEMO_DOCTOR_COUNT / SPECIALIZATIONS.length }, () => s.slug)),
  );

  const usedNames = new Set<string>();
  const doctors: DemoDoctor[] = [];
  let index = 0;

  for (const plan of COUNTRY_PLAN) {
    for (let k = 0; k < plan.count; k++) {
      index += 1;
      const seedKey = `demo-doctor-${String(index).padStart(3, "0")}`;
      const primarySpecialty = specialtySlots[index - 1]!;
      const profile = SPECIALTY_PROFILES[primarySpecialty]!;

      let fullName = "";
      do {
        const female = rng() < 0.5;
        fullName = `${pick(rng, female ? FIRST_NAMES.female : FIRST_NAMES.male)} ${pick(rng, LAST_NAMES)}`;
      } while (usedNames.has(fullName));
      usedNames.add(fullName);

      const experienceYears = intBetween(rng, 3, 32);
      const professionalTitle = `${seniority(experienceYears)} ${profile.noun}`;
      const subSpecialization = pick(rng, profile.subs);
      const institutions = INSTITUTIONS[plan.country];
      const trainingInstitution = pick(rng, institutions);

      const gradYear = CURRENT_YEAR - experienceYears - intBetween(rng, 4, 6);
      const qualifications: DemoQualification[] = [
        {
          qualification: `${profile.degree ?? PRIMARY_DEGREE[plan.country]} (illustrative)`,
          institution: institutions[0]!,
          country: plan.country,
          year: gradYear,
        },
        {
          qualification: `${profile.training} (illustrative)`,
          institution: trainingInstitution,
          country: plan.country,
          year: Math.min(CURRENT_YEAR - experienceYears, CURRENT_YEAR - 1),
        },
      ];
      if (experienceYears >= 12 && rng() < 0.5) {
        qualifications.push({
          qualification: `Advanced fellowship in ${lower(subSpecialization)} (illustrative)`,
          institution: institutions[1]!,
          country: plan.country,
          year: CURRENT_YEAR - experienceYears + intBetween(rng, 2, 5),
        });
      }

      const languages = ["English", "Urdu"];
      const extra = EXTRA_LANGUAGES[plan.country];
      if (extra && rng() < 0.7) languages.push(extra[0]!);
      if (rng() < 0.45) languages.push(pick(rng, LOCAL_LANGUAGES));

      const r = rng();
      const onlineOnlyChance = profile.onlineFriendly ? 0.1 : 0;
      const inPersonOnlyChance = profile.onlineFriendly ? 0.15 : 0.45;
      const consultationTypes: ConsultationType[] =
        r < onlineOnlyChance
          ? ["online"]
          : r < onlineOnlyChance + inPersonOnlyChance
            ? ["in_person"]
            : ["in_person", "online"];

      const city: City = rng() < 0.55 ? "Islamabad" : "Rawalpindi";
      const tierBase = { 1: 1500, 2: 2500, 3: 3500 }[profile.tier];
      const consultationFee = Math.min(9000, roundTo(tierBase + experienceYears * 90 + intBetween(rng, 0, 1200), 500));

      const displayName = `Dr. ${fullName}`;
      const partial: Omit<DemoDoctor, "biography"> = {
        seedKey,
        slug: `${slugify(fullName)}-${String(index).padStart(3, "0")}`,
        fullName,
        displayName,
        professionalTitle,
        subSpecialization,
        primarySpecialty,
        secondarySpecialty: profile.secondary && rng() < 0.5 ? profile.secondary : null,
        experienceYears,
        trainingCountry: plan.country,
        trainingInstitution,
        qualifications,
        languages,
        consultationFee,
        consultationTypes,
        city,
        practiceLocation: `${city} (demo location)`,
        availability: availability(rng, consultationTypes, city, profile.procedural),
        demoRating: Math.round((3.6 + rng() * 1.3) * 10) / 10,
        demoReviewCount: intBetween(rng, 6, 480),
        procedures: profile.procedures
          .filter((_, i) => i === 0 || rng() < 0.6)
          .map((p) => {
            const totalCases = intBetween(rng, 40, 60 + experienceYears * 30);
            const rate = 0.88 + rng() * 0.11;
            return {
              name: p.name,
              specialtySlug: primarySpecialty,
              totalCases,
              successfulOutcomes: Math.round(totalCases * rate),
              outcomeDefinition: `${p.outcome} (illustrative definition)`,
              reportingStart: "2024-01-01",
              reportingEnd: "2025-12-31",
              source: ILLUSTRATIVE_SOURCE,
            };
          }),
      };
      doctors.push({ ...partial, biography: biography(rng, partial) });
    }
  }
  return doctors;
}
