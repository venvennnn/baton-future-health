import { accountsEnabled } from "@/lib/accounts/flag";
import { listWorkspaceRecordsWith } from "@/lib/data/supabase-source";
import { dropoutRisk } from "@/lib/risk";
import { createServiceSupabase } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  if (!accountsEnabled()) return Response.json({ error: "Not found" }, { status: 404 });
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const supabase = createServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase service role is not configured." }, { status: 503 });
  const { data: orgs, error } = await supabase.from("organisations").select("id").is("deleted_at", null);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  let stored = 0;
  for (const org of (orgs ?? []) as { id: string }[]) {
    const cases = await listWorkspaceRecordsWith(supabase, org.id);
    const results = cases.map((item) => {
      const risk = dropoutRisk(item);
      return { id: item.id, p: risk.p, band: risk.band, contributions: risk.contributions };
    });
    const { error: insertError } = await supabase.from("model_runs").insert({
      org_id: org.id,
      kind: "risk",
      params_json: { cases: cases.length, schedule: "nightly" },
      results_json: { cases: results },
    });
    if (!insertError) stored += 1;
  }
  return Response.json({ organisations: stored });
}
