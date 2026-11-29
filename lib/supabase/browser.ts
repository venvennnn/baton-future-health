"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabasePublicEnv } from "./env";

export function createBrowserSupabase() {
  const env = supabasePublicEnv();
  if (!env) return null;
  return createBrowserClient(env.url, env.anonKey);
}
