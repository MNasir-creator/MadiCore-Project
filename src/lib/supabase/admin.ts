import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Privileged client using the SECRET key. Bypasses RLS: use only in narrow server-side jobs
 * (notification outbox worker, PDF storage, seeding) and never with user-supplied filters
 * that haven't been authorised first. Importing this from client code fails the build.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set.");
  const { supabaseUrl } = publicEnv();
  return createSupabaseClient<Database>(supabaseUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
