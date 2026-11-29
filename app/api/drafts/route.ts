import { accountsEnabled } from "@/lib/accounts/flag";
import { GEMINI_MODEL, geminiDraft } from "@/lib/ai/gemini";
import { workspaceCaseByExternalId } from "@/lib/data/supabase-source";
import { caseFacts, draftPrompt, templateDraft, type DraftKind, type DraftLanguage } from "@/lib/draft";
import { checkDraft } from "@/lib/guardrails/draft";
import { clientAddress, rateLimit } from "@/lib/rate-limit";
import { captureError } from "@/lib/sentry";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadWorkspace } from "@/lib/workspace/context";

export async function POST(request: Request) {
  if (!accountsEnabled()) return Response.json({ error: "Not found" }, { status: 404 });
  if (!rateLimit(`draft:${clientAddress(request.headers.get("x-forwarded-for"))}`, 30, 60 * 60 * 1000).ok) {
    return Response.json({ error: "Too many draft requests." }, { status: 429 });
  }
  const workspace = await loadWorkspace();
  if (!workspace) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (workspace.role === "admin") return Response.json({ error: "A clinician or navigator requests a draft." }, { status: 403 });
  let body: { case_id?: string; kind?: string; language?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Expected JSON." }, { status: 400 });
  }
  const kind: DraftKind | null = body.kind === "sbar" ? "sbar" : body.kind === "teach_back" || body.kind === "teachback" ? "teachback" : null;
  const language: DraftLanguage | null = body.language === "ar" || body.language === "en" ? body.language : null;
  if (!body.case_id || !kind || !language) return Response.json({ error: "case_id, kind, and language are required." }, { status: 400 });
  const supabase = await createServerSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: limits } = await supabase.from("org_limits").select("drafts_per_day").eq("org_id", workspace.orgId).maybeSingle();
  const cap = (limits as { drafts_per_day: number } | null)?.drafts_per_day ?? 0;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const { count } = await supabase.from("drafts").select("id", { count: "exact", head: true }).eq("org_id", workspace.orgId).gte("created_at", start.toISOString());
  if ((count ?? 0) >= cap) return Response.json({ error: "This workspace has used its draft quota for today.", remaining: 0 }, { status: 429 });
  const found = await workspaceCaseByExternalId(workspace.orgId, body.case_id);
  if (!found) return Response.json({ error: "Case not in this workspace." }, { status: 404 });
  const prompt = draftPrompt(found.record, kind, language);
  const facts = caseFacts(found.record);
  let text = "";
  let source: "model" | "template" = "template";
  let guardrail = checkDraft("", facts, language);
  try {
    text = await geminiDraft(prompt.system, prompt.user);
    guardrail = checkDraft(text, facts, language);
    if (guardrail.ok) source = "model";
  } catch (error) {
    await captureError(error, { route: "drafts", org: workspace.orgId });
    guardrail = { ok: false, reasons: ["Model request failed."] };
  }
  if (source !== "model") {
    text = templateDraft(found.record, kind, language);
    source = "template";
  }
  const { error } = await supabase.from("drafts").insert({
    org_id: workspace.orgId,
    case_id: found.id,
    kind: kind === "teachback" ? "teach_back" : "sbar",
    language,
    body: text,
    source,
    model_name: source === "model" ? GEMINI_MODEL : null,
    guardrail_result_json: guardrail,
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ text, source, badge: source === "model" ? "AI draft" : "Template draft", model: GEMINI_MODEL, remaining: Math.max(cap - (count ?? 0) - 1, 0) });
}
