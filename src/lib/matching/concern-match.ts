import { CONCERNS, type ConcernRef } from "@/lib/catalog/concerns";
import { specializationBySlug, type SpecializationRef } from "@/lib/catalog/specializations";

export interface SpecialtySuggestion {
  specialization: SpecializationRef;
  /** 0–1 relevance */
  relevance: number;
  /** concerns that contributed, for the explanation */
  matchedConcerns: string[];
}

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Matches keyword on word boundaries so "ear" does not fire inside "years". */
function containsPhrase(text: string, phrase: string) {
  const p = normalise(phrase);
  return new RegExp(`(^|\\s)${p.replace(/\s/g, "\\s")}(s|es)?(\\s|$)`).test(text);
}

export function matchConcerns(text: string): ConcernRef[] {
  const t = normalise(text);
  if (!t) return [];
  return CONCERNS.filter((c) => c.keywords.some((k) => containsPhrase(t, k)));
}

/**
 * Deterministic, explainable specialty suggestions for free text or a concern slug.
 * Not a diagnosis: it only points to the kind of doctor who usually sees this concern.
 */
export function suggestSpecialties(concerns: readonly ConcernRef[]): SpecialtySuggestion[] {
  const acc = new Map<string, SpecialtySuggestion>();
  for (const concern of concerns) {
    for (const [slug, weight] of Object.entries(concern.specialties)) {
      const spec = specializationBySlug.get(slug);
      if (!spec) continue;
      const existing = acc.get(slug);
      if (existing) {
        existing.relevance = Math.max(existing.relevance, weight);
        existing.matchedConcerns.push(concern.label);
      } else {
        acc.set(slug, { specialization: spec, relevance: weight, matchedConcerns: [concern.label] });
      }
    }
  }
  return [...acc.values()].sort(
    (a, b) => b.relevance - a.relevance || a.specialization.name.localeCompare(b.specialization.name),
  );
}
