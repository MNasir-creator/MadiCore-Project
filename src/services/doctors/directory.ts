import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

export type ConsultationType = Database["public"]["Enums"]["consultation_type"];
export type DirectoryDoctor = Database["public"]["Functions"]["search_doctors"]["Returns"][number];
export type DirectorySort = "match" | "rating" | "experience" | "fee" | "availability";

export interface DirectorySearch {
  query?: string;
  specialties?: string[];
  city?: string;
  mode?: ConsultationType;
  day?: number;
  sort?: DirectorySort;
  page?: number;
}

export const DIRECTORY_PAGE_SIZE = 12;

/** Public, cached directory search. Only published profiles are visible (RLS). */
export async function searchDirectory(search: DirectorySearch) {
  "use cache";
  cacheTag("directory");
  cacheLife("minutes");

  const page = Math.max(1, search.page ?? 1);
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("search_doctors", {
    p_query: search.query || undefined,
    p_specialties: search.specialties?.length ? search.specialties : undefined,
    p_city: search.city || undefined,
    p_mode: search.mode,
    p_day: search.day,
    p_sort: search.sort ?? "match",
    p_limit: DIRECTORY_PAGE_SIZE,
    p_offset: (page - 1) * DIRECTORY_PAGE_SIZE,
  });
  if (error) throw new Error(`Doctor search failed: ${error.message}`);
  const doctors = data ?? [];
  return { doctors, total: Number(doctors[0]?.total_count ?? 0), page, pageSize: DIRECTORY_PAGE_SIZE };
}

export interface DoctorProfile {
  doctor_id: string;
  slug: string;
  display_name: string;
  professional_title: string;
  biography: string | null;
  experience_years: number;
  training_country: string | null;
  practice_location: string | null;
  languages: string[];
  consultation_fee: number;
  consultation_types: ConsultationType[];
  is_demo: boolean;
  is_verified: boolean;
  demo_rating: number | null;
  demo_review_count: number | null;
  specialties: { slug: string; name: string; is_primary: boolean }[];
  qualifications: {
    qualification: string;
    institution: string | null;
    country: string | null;
    year: number | null;
    is_demo: boolean;
  }[];
  availability: {
    day_of_week: number;
    start: string;
    end: string;
    slot_minutes: number;
    type: ConsultationType;
    clinic: { name: string; city: string; area: string; is_demo: boolean } | null;
  }[];
  procedures: {
    name: string;
    is_demo: boolean;
    metrics:
      | {
          total_cases: number;
          successful_outcomes: number;
          outcome_definition: string;
          reporting_start: string;
          reporting_end: string;
          source: string;
          source_url: string | null;
          verification_status: string;
          is_demo: boolean;
        }[]
      | null;
  }[];
  verified_reviews: {
    count: number;
    average: number | null;
    recent: { rating: number; text: string | null; created_at: string }[];
  };
}

/** Public, cached doctor profile by slug, or null when not published. */
export async function getDoctorProfile(slug: string): Promise<DoctorProfile | null> {
  "use cache";
  cacheTag("directory", `doctor:${slug}`);
  cacheLife("minutes");

  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("get_doctor_profile", { p_slug: slug });
  if (error) throw new Error(`Doctor profile failed: ${error.message}`);
  return (data as unknown as DoctorProfile | null) ?? null;
}
