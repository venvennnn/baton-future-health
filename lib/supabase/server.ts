import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublicEnv } from "./env";

/** Cookie session for the signed-in member. Uses the anon key, so Row-Level Security applies. */
export async function createServerSupabase() {
  const env = supabasePublicEnv();
  if (!env) return null;
  const store = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return store.getAll();
      },
      setAll(items) {
        try {
          for (const item of items) store.set(item.name, item.value, item.options);
        } catch {
          /* Server Components cannot always write cookies. Middleware refreshes the session. */
        }
      },
    },
  });
}
