import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client acting as the signed-in user, for Server Components, Server Actions and
 * Route Handlers. All queries run under Row Level Security.
 */
export async function createClient() {
  // Session-bound data is always request-time. Declaring it up front stops prerendering here,
  // before the auth client reads the clock (Date.now) while loading the session.
  await connection();
  const cookieStore = await cookies();
  const { supabaseUrl, supabaseKey } = publicEnv();

  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy refreshes
          // the session, so this is safe to ignore.
        }
      },
    },
  });
}
