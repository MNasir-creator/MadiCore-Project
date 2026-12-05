import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Anonymous client with no session (no cookies). Used for public, cacheable reads such as the
 * doctor directory. RLS applies exactly as for a signed-out visitor.
 */
export function createPublicClient() {
  const { supabaseUrl, supabaseKey } = publicEnv();
  return createSupabaseClient<Database>(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
