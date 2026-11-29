import { createServerSupabase } from "@/lib/supabase/server";
import { ORG_COOKIE } from "@/lib/workspace/context";
import { cookies } from "next/headers";

export async function acceptInviteToken(token: string): Promise<{ error?: string; orgId?: string }> {
  const supabase = await createServerSupabase();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("accept_invite", { invite_token: token });
  if (error) return { error: error.message };
  const orgId = String(data ?? "");
  if (!orgId) return { error: "Invite could not be accepted." };
  const store = await cookies();
  store.set(ORG_COOKIE, orgId, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" });
  return { orgId };
}
