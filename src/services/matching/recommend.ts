import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { normaliseWeights, rankCandidates, type MatchPreferences, type MatchWeights } from "@/lib/matching/score";
import type { ConsultationType, DirectoryDoctor } from "@/services/doctors/directory";

/** Administrator-set weights (app_settings 'matching.weights'), validated and normalised. */
export async function getMatchingWeights(): Promise<MatchWeights> {
  "use cache";
  cacheTag("settings");
  cacheLife("minutes");
  const supabase = createPublicClient();
  const { data } = await supabase.from("app_settings").select("value").eq("key", "matching.weights").maybeSingle();
  return normaliseWeights(data?.value);
}

/** All published doctors for the given specialties (or all), as matching candidates. Public and cached. */
async function getCandidates(specialties: string[], mode?: ConsultationType) {
  "use cache";
  cacheTag("directory");
  cacheLife("minutes");
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("search_doctors", {
    p_specialties: specialties.length ? specialties : undefined,
    p_mode: mode,
    p_sort: "match",
    p_limit: 300,
    p_offset: 0,
  });
  if (error) throw new Error(`Doctor search failed: ${error.message}`);
  return data ?? [];
}

export interface RecommendInput {
  specialtyRelevance: Map<string, number>;
  city?: "Islamabad" | "Rawalpindi";
  mode?: ConsultationType;
  language?: string;
  maxFee?: number;
  today: string;
  limit?: number;
}

/**
 * Deterministic recommendations. Hard filters (visit type, language, fee) remove doctors;
 * everything else is scored and explained. No personal data is stored or sent anywhere.
 */
export async function recommendDoctors(input: RecommendInput) {
  const [weights, candidates] = await Promise.all([
    getMatchingWeights(),
    getCandidates([...input.specialtyRelevance.keys()].sort(), input.mode),
  ]);
  const filtered = candidates.filter(
    (d) =>
      (!input.language || d.languages.includes(input.language)) &&
      (input.maxFee == null || Number(d.consultation_fee) <= input.maxFee),
  );
  const prefs: MatchPreferences = {
    specialtyRelevance: input.specialtyRelevance,
    city: input.city,
    mode: input.mode,
    today: input.today,
  };
  const ranked = rankCandidates(
    filtered.map((d) => ({
      ...d,
      demo_rating: d.demo_rating == null ? null : Number(d.demo_rating),
      verified_rating: d.verified_rating == null ? null : Number(d.verified_rating),
    })),
    prefs,
    weights,
  );
  return {
    weights,
    considered: filtered.length,
    excluded: candidates.length - filtered.length,
    results: ranked.slice(0, input.limit ?? 6) as {
      doctor: DirectoryDoctor;
      match: (typeof ranked)[number]["match"];
    }[],
  };
}
