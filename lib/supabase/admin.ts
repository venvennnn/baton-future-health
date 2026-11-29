import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabasePublicEnv, supabaseServiceKey } from "./env";

/**
 * Service-role client. Bypasses Row-Level Security.
 * Server-only: cron and other trusted jobs. Never import this from a client component.
 */
export function createServiceSupabase() {
  const env = supabasePublicEnv();
  const key = supabaseServiceKey();
  if (!env || !key) return null;
  return createClient(env.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
