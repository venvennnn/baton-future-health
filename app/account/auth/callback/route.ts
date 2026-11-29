import { accountsEnabled } from "@/lib/accounts/flag";
import { createServerSupabase } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  if (!accountsEnabled()) return NextResponse.json({ error: "Accounts are turned off." }, { status: 404 });
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/signup/workspace";
  const supabase = await createServerSupabase();
  if (supabase && code) await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(next, url.origin));
}
