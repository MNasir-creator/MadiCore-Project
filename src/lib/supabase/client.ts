"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** Browser client acting as the signed-in user (RLS applies). Used for uploads and Realtime. */
export function createClient() {
  if (!client) {
    const { supabaseUrl, supabaseKey } = publicEnv();
    client = createBrowserClient<Database>(supabaseUrl, supabaseKey);
  }
  return client;
}
