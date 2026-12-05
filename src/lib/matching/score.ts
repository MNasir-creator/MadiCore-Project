/**
 * Deterministic, explainable doctor recommendations.
 *
 * Every doctor gets six factor scores between 0 and 1, which are combined with administrator-set
 * weights into a 0–100 match score. Each factor carries a plain-English reason, so the ranking can
 * always be explained. Nothing here diagnoses: the specialty factor only reflects which kind of
 * doctor usually sees a concern. The weights are product-design choices, not clinical evidence.
 */

export const FACTORS = [
  "specialization",
  "qualifications",
  "experience",
  "availability",
  "feedback",
  "location",
] as const;
export type Factor = (typeof FACTORS)[number];
export type MatchWeights = Record<Factor, number>;

/** Defaults from the project brief: 40/20/15/10/10/5. */
export const DEFAULT_WEIGHTS: MatchWeights = {
  specialization: 0.4,
  qualifications: 0.2,
  experience: 0.15,
  availability: 0.1,
  feedback: 0.1,
  location: 0.05,
};

export const FACTOR_LABELS: Record<Factor, string> = {
  specialization: "Specialty fit",
  qualifications: "Qualifications",
  experience: "Experience",
  availability: "Availability",
  feedback: "Patient feedback",
  location: "Location",
};

/** Accepts the stored setting (any JSON) and returns weights that are valid and sum to 1. */
export function normaliseWeights(raw: unknown): MatchWeights {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return DEFAULT_WEIGHTS;
  const out = {} as MatchWeights;
  let total = 0;
  for (const f of FACTORS) {
    const v = Number((raw as Record<string, unknown>)[f]);
    out[f] = Number.isFinite(v) && v > 0 ? v : 0;
    total += out[f];
  }
  if (total <= 0) return DEFAULT_WEIGHTS;
  for (const f of FACTORS) out[f] = out[f] / total;
  return out;
}

export interface MatchCandidate {
  doctor_id: string;
  display_name: string;
  primary_specialty_slug: string | null;
  primary_specialty_name: string | null;
  experience_years: number;
  public_qualifications: unknown;
  is_demo: boolean;
  demo_rating: number | null;
  demo_review_count: number | null;
  verified_rating: number | null;
  verified_review_count: number | null;
  practice_location: string | null;
  consultation_types: string[];
  /** YYYY-MM-DD of the next weekday with open hours, within 14 days */
  next_available_date: string | null;
}

export interface MatchPreferences {
  /** specialty slug → relevance 0–1 (from the concern, or 1 for a chosen specialty) */
  specialtyRelevance: ReadonlyMap<string, number>;
  /** "Islamabad" | "Rawalpindi" */
  city?: string;
  mode?: "in_person" | "online";
  /** clinic "today" as YYYY-MM-DD */
  today: string;
}

export interface FactorResult {
  factor: Factor;
  label: string;
  weight: number;
  /** 0–1 */
  value: number;
  /** contribution to the 0–100 score */
  points: number;
  reason: string;
  /** true when the factor uses illustrative demo data */
  illustrative?: boolean;
}

export interface MatchResult {
  score: number;
  factors: FactorResult[];
}

const POSTGRADUATE =
  /\b(fellowship|residency|fcps|mcps|mrcp|frcp|frcs|mrcs|mrcog|frcog|mrcpch|frcpc|facc|facs|facp|fracp|fracs|board|specialist|diploma|ph\.?d|ms|mph|msc|dch|dgo)\b/i;
// MBBS and the North American MD are first medical degrees, so they don't count as postgraduate.

export function qualificationScore(qualifications: unknown): { value: number; reason: string } {
  const list = Array.isArray(qualifications) ? qualifications.filter((q): q is string => typeof q === "string") : [];
  if (list.length === 0) return { value: 0.2, reason: "No qualifications listed" };
  const postgrad = list.filter((q) => POSTGRADUATE.test(q)).length;
  if (postgrad === 0)
    return { value: 0.45, reason: `${list.length} qualification${list.length === 1 ? "" : "s"} listed` };
  const value = Math.min(1, 0.5 + 0.2 * postgrad);
  return {
    value,
    reason: `${postgrad} postgraduate qualification${postgrad === 1 ? "" : "s"}`,
  };
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export function scoreCandidate(c: MatchCandidate, prefs: MatchPreferences, weights: MatchWeights): MatchResult {
  const factors: FactorResult[] = [];
  const add = (factor: Factor, value: number, reason: string, illustrative?: boolean) => {
    const v = Math.max(0, Math.min(1, value));
    factors.push({
      factor,
      label: FACTOR_LABELS[factor],
      weight: weights[factor],
      value: v,
      points: v * weights[factor] * 100,
      reason,
      illustrative,
    });
  };

  // Specialty fit
  const relevance = c.primary_specialty_slug ? (prefs.specialtyRelevance.get(c.primary_specialty_slug) ?? 0) : 0;
  const spec = c.primary_specialty_name ?? "This specialty";
  add(
    "specialization",
    prefs.specialtyRelevance.size === 0 ? 0.5 : relevance,
    prefs.specialtyRelevance.size === 0
      ? "No concern given, so every specialty counts the same"
      : relevance >= 1
        ? `${spec} is the main specialty for this concern`
        : relevance >= 0.5
          ? `${spec} is also relevant to this concern`
          : relevance > 0
            ? `${spec} sometimes helps with this concern`
            : `${spec} doesn't usually treat this concern`,
  );

  // Qualifications
  const q = qualificationScore(c.public_qualifications);
  add("qualifications", q.value, q.reason, c.is_demo || undefined);

  // Experience: saturates at 25 years
  const years = Math.max(0, c.experience_years);
  add(
    "experience",
    years / 25,
    years === 1 ? "1 year in practice" : `${years} years in practice`,
    c.is_demo || undefined,
  );

  // Availability: sooner is better, within two weeks
  if (c.next_available_date) {
    const d = Math.max(0, daysBetween(prefs.today, c.next_available_date));
    add(
      "availability",
      1 - d / 14,
      d === 0 ? "Has hours today" : d === 1 ? "Has hours tomorrow" : `Next open day in ${d} days`,
    );
  } else add("availability", 0, "No open hours in the next two weeks");

  // Feedback: verified reviews first (3 or more), then illustrative demo ratings, else neutral
  const verified = c.verified_review_count ?? 0;
  if (verified >= 3 && c.verified_rating != null) {
    add(
      "feedback",
      (Number(c.verified_rating) - 1) / 4,
      `${Number(c.verified_rating).toFixed(1)} from ${verified} verified reviews`,
    );
  } else if (c.is_demo && c.demo_rating != null) {
    add("feedback", (Number(c.demo_rating) - 1) / 4, `${Number(c.demo_rating).toFixed(1)} illustrative rating`, true);
  } else add("feedback", 0.5, "Not enough verified reviews yet, so a neutral score");

  // Location
  const where = c.practice_location ?? "";
  if (prefs.mode === "online") add("location", 1, "Online visit, so location doesn't matter");
  else if (!prefs.city) add("location", 1, "No location preference");
  else if (!where) add("location", 0.5, "Clinic location not listed");
  else if (where.toLowerCase().startsWith(prefs.city.toLowerCase())) add("location", 1, `Practises in ${prefs.city}`);
  else add("location", 0.4, `Practises in ${where.split(" (")[0]}, not ${prefs.city}`);

  const score = Math.round(factors.reduce((s, f) => s + f.points, 0));
  return { score, factors };
}

/** Ranks candidates: score, then sooner availability, then name, so ties always resolve the same way. */
export function rankCandidates<T extends MatchCandidate>(
  candidates: readonly T[],
  prefs: MatchPreferences,
  weights: MatchWeights,
) {
  return candidates
    .map((c) => ({ doctor: c, match: scoreCandidate(c, prefs, weights) }))
    .sort(
      (a, b) =>
        b.match.score - a.match.score ||
        (a.doctor.next_available_date ?? "9999").localeCompare(b.doctor.next_available_date ?? "9999") ||
        a.doctor.display_name.localeCompare(b.doctor.display_name),
    );
}

/** The two strongest reasons, for a one-line summary. */
export function topReasons(result: MatchResult, n = 2) {
  return [...result.factors]
    .filter((f) => f.value >= 0.6)
    .sort((a, b) => b.points - a.points)
    .slice(0, n)
    .map((f) => f.reason);
}
