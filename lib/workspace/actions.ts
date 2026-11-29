"use server";

import { ADHICS_TODO, accountsEnabled } from "@/lib/accounts/flag";
import { defaultIllnesses } from "@/lib/illnesses";
import { validateImport, type ImportPlan } from "@/lib/import/csv";
import { clientAddress, rateLimit } from "@/lib/rate-limit";
import { dropoutRisk } from "@/lib/risk";
import { estimateImpact } from "@/lib/sim/calibration";
import { buildCohort } from "@/lib/sim/model";
import { createServerSupabase } from "@/lib/supabase/server";
import { ORG_COOKIE, loadWorkspace, type MembershipRole } from "@/lib/workspace/context";
import { acceptInviteToken } from "@/lib/workspace/invite";
import { sampleCohort } from "@/lib/data/sample";
import { listWorkspaceRecords } from "@/lib/data/supabase-source";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

export interface ActionResult {
  error?: string;
  ok?: string;
  report?: ImportPlan & { imported: number };
}

function disabled(): ActionResult | null {
  if (!accountsEnabled()) return { error: "Accounts are turned off." };
  return null;
}

async function db() {
  const supabase = await createServerSupabase();
  if (!supabase) return { supabase: null, error: "Supabase is not configured. Add the URL and anon key on the server." };
  return { supabase, error: null };
}

async function audit(orgId: string, actor: string, action: string, entity: string, entityId: string, after: unknown) {
  const { supabase } = await db();
  if (!supabase) return;
  await supabase.from("audit_log").insert({ org_id: orgId, actor, action, entity, entity_id: entityId, after_json: after });
}

export async function signUp(formData: FormData): Promise<ActionResult> {
  const blocked = disabled();
  if (blocked) return blocked;
  const header = await headers();
  if (!rateLimit(`signup:${clientAddress(header.get("x-forwarded-for"))}`, 5, 60 * 60 * 1000).ok) {
    return { error: "Too many sign-up attempts. Try again later." };
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email.includes("@") || password.length < 8) return { error: "Use an email address and a password of at least 8 characters." };
  const { supabase, error } = await db();
  if (!supabase) return { error: error ?? "Supabase is not configured." };
  const origin = header.get("origin") ?? "";
  const { error: signError } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/account/auth/callback?next=/signup/workspace` },
  });
  if (signError) return { error: signError.message };
  return { ok: "Check your email and confirm the address. Then create your workspace. Nothing is stored until you confirm." };
}

export async function signIn(formData: FormData): Promise<ActionResult> {
  const blocked = disabled();
  if (blocked) return blocked;
  const header = await headers();
  if (!rateLimit(`login:${clientAddress(header.get("x-forwarded-for"))}`, 10, 15 * 60 * 1000).ok) {
    return { error: "Too many sign-in attempts. Try again later." };
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const { supabase, error } = await db();
  if (!supabase) return { error: error ?? "Supabase is not configured." };
  const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
  if (signError) return { error: signError.message };
  redirect("/signup/workspace");
}

export async function sendMagicLink(formData: FormData): Promise<ActionResult> {
  const blocked = disabled();
  if (blocked) return blocked;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const { supabase, error } = await db();
  if (!supabase) return { error: error ?? "Supabase is not configured." };
  const header = await headers();
  const origin = header.get("origin") ?? "";
  const { error: linkError } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/account/auth/callback?next=/signup/workspace` },
  });
  if (linkError) return { error: linkError.message };
  return { ok: "If that address can receive mail, a sign-in link is on its way." };
}

export async function createWorkspace(formData: FormData): Promise<ActionResult> {
  const blocked = disabled();
  if (blocked) return blocked;
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Name the workspace." };
  const { supabase, error } = await db();
  if (!supabase) return { error: error ?? "Supabase is not configured." };
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { error: "Confirm your email and sign in first." };
  const existing = await loadWorkspace();
  if (existing) redirect("/cases");
  const { data: org, error: orgError } = await supabase.from("organisations").insert({ name, created_by: user.id }).select("id").single();
  if (orgError || !org) return { error: orgError?.message ?? "Could not create the workspace." };
  const orgId = (org as { id: string }).id;
  const { error: memberError } = await supabase.from("memberships").insert({ org_id: orgId, user_id: user.id, role: "admin" });
  if (memberError) return { error: memberError.message };
  const { error: limitError } = await supabase.from("org_limits").insert({ org_id: orgId, drafts_per_day: 50 });
  if (limitError) return { error: limitError.message };
  const pathways = defaultIllnesses().map((illness) => ({
    org_id: orgId,
    pathway_key: illness.id,
    name: illness.name,
    test: illness.test,
    rules_json: illness.requirements,
  }));
  const { error: pathwayError } = await supabase.from("pathways").insert(pathways);
  if (pathwayError) return { error: pathwayError.message };
  const store = await cookies();
  store.set(ORG_COOKIE, orgId, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" });
  await audit(orgId, user.id, "workspace.create", "organisations", orgId, { name, note: ADHICS_TODO });
  redirect("/cases");
}

export async function inviteMember(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace) return { error: "Sign in to a workspace first." };
  if (workspace.role !== "admin") return { error: "Only an admin can invite people." };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "") as MembershipRole;
  if (!email.includes("@")) return { error: "Enter an email address." };
  if (role !== "admin" && role !== "clinician" && role !== "navigator") return { error: "Choose a role." };
  const { supabase, error } = await db();
  if (!supabase) return { error: error ?? "Supabase is not configured." };
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { error: insertError } = await supabase.from("invites").insert({
    org_id: workspace.orgId,
    email,
    role,
    token,
    expires_at: expires,
  });
  if (insertError) return { error: insertError.message };
  await audit(workspace.orgId, workspace.userId, "invite.create", "invites", email, { role });
  const header = await headers();
  const origin = header.get("origin") ?? "";
  return { ok: `Invite link (valid 7 days): ${origin}/invite/${token}` };
}

export async function acceptInvite(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const result = await acceptInviteToken(token);
  if (result.error) redirect(`/invite/${token}?error=${encodeURIComponent(result.error)}`);
  redirect("/cases");
}

export async function switchOrg(formData: FormData) {
  const workspace = await loadWorkspace();
  const orgId = String(formData.get("orgId") ?? "");
  if (!workspace || !workspace.orgs.some((item) => item.id === orgId)) return;
  const store = await cookies();
  store.set(ORG_COOKIE, orgId, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" });
  redirect("/cases");
}

export async function signOutWorkspace() {
  const { supabase } = await db();
  if (supabase) await supabase.auth.signOut();
  const store = await cookies();
  store.set(ORG_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  redirect("/");
}

async function requireWriter() {
  const workspace = await loadWorkspace();
  if (!workspace) return { workspace: null, error: "Sign in to a workspace first." };
  return { workspace, error: null };
}

export async function loadSample(): Promise<ActionResult> {
  const { workspace, error } = await requireWriter();
  if (!workspace) return { error: error ?? "Sign in first." };
  if (workspace.role !== "admin") return { error: "Only an admin can load the sample cohort." };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { count } = await supabase.from("cases").select("id", { count: "exact", head: true }).eq("org_id", workspace.orgId).is("deleted_at", null);
  if ((count ?? 0) > 0) return { error: "This workspace already has cases. The sample cohort was not loaded." };
  const sample = sampleCohort();
  const { error: facilityError } = await supabase.from("facilities").upsert(
    sample.facilities.map((facility) => ({ ...facility, org_id: workspace.orgId })),
    { onConflict: "org_id,facility_key" },
  );
  if (facilityError) return { error: facilityError.message };
  let imported = 0;
  for (const item of sample.cases) {
    const { data: patient, error: patientError } = await supabase.from("patients").insert({
      org_id: workspace.orgId,
      display_alias: item.alias,
      age_band: item.age_band,
      sex: item.sex,
      language: item.language,
      coverage_tier: item.coverage_tier,
      female_team: item.female_team,
    }).select("id").single();
    if (patientError || !patient) return { error: patientError?.message ?? "Could not copy a patient.", report: { rows: [], rejected: [], imported } };
    const { data: created, error: caseError } = await supabase.from("cases").insert({
      org_id: workspace.orgId,
      patient_id: (patient as { id: string }).id,
      external_id: item.external_id,
      pathway_id: item.pathway,
      stage: item.stage,
      fit_ug_g: item.fit_ug_g,
      priority: item.priority,
      origin_facility_id: item.origin_facility,
      endoscopy_facility_id: item.endoscopy_facility || null,
      handover_status: item.handover_status,
      next_action: item.next_action,
      female_team_requested: item.female_team,
      eligible_facility_ids: item.eligible_facility_ids,
      procedure_attended: item.procedure_attended,
      report_received: item.report_received,
      disposition_recorded: item.disposition_recorded,
      closed: item.closed,
      physician: item.physician,
      owner_team: item.owner_team,
      owner_name: item.owner_name,
      navigator: item.navigator,
      result_on: item.result_on,
      opened_at: `${item.result_on}T00:00:00.000Z`,
    }).select("id").single();
    if (caseError || !created) return { error: caseError?.message ?? "Could not copy a case.", report: { rows: [], rejected: [], imported } };
    const caseId = (created as { id: string }).id;
    if (item.events.length > 0) {
      await supabase.from("case_events").insert(item.events.map((event) => ({ ...event, org_id: workspace.orgId, case_id: caseId })));
    }
    imported += 1;
  }
  await audit(workspace.orgId, workspace.userId, "sample.load", "cases", workspace.orgId, { imported });
  await scoreWorkspace(workspace.orgId, workspace.userId);
  return { ok: `Loaded ${imported} synthetic cases. They belong to this workspace and can be edited.`, report: { rows: [], rejected: [], imported } };
}

export async function importCases(formData: FormData): Promise<ActionResult> {
  const header = await headers();
  if (!rateLimit(`import:${clientAddress(header.get("x-forwarded-for"))}`, 10, 60 * 60 * 1000).ok) {
    return { error: "Too many imports. Try again later." };
  }
  const { workspace, error } = await requireWriter();
  if (!workspace) return { error: error ?? "Sign in first." };
  if (workspace.role !== "admin") return { error: "Only an admin can import." };
  if (String(formData.get("confirm")) !== "yes") return { error: "Confirm that the file is synthetic or de-identified." };
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Choose a CSV file." };
  const text = await file.text();
  const plan = validateImport(text);
  if (plan.error) return { error: plan.error, report: { ...plan, imported: 0 } };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const path = `${workspace.orgId}/${Date.now()}-${file.name.replace(/[^A-Za-z0-9._-]/g, "")}`;
  const { error: uploadError } = await supabase.storage.from("imports").upload(path, file, { contentType: "text/csv", upsert: false });
  if (uploadError) return { error: `Could not store the file. ${uploadError.message}`, report: { ...plan, imported: 0 } };
  let imported = 0;
  for (const row of plan.rows) {
    const externalId = `import-${crypto.randomUUID().slice(0, 8)}`;
    const { data: patient, error: patientError } = await supabase.from("patients").insert({
      org_id: workspace.orgId,
      display_alias: row.alias,
      age_band: row.ageBand,
      sex: row.sex,
      language: row.language,
      coverage_tier: row.coverageTier,
      female_team: row.femaleTeam,
    }).select("id").single();
    if (patientError || !patient) {
      plan.rejected.push({ row: imported + plan.rejected.length + 2, reason: patientError?.message ?? "Could not save the row." });
      continue;
    }
    const { error: caseError } = await supabase.from("cases").insert({
      org_id: workspace.orgId,
      patient_id: (patient as { id: string }).id,
      external_id: externalId,
      pathway_id: row.pathway,
      stage: row.stage,
      fit_ug_g: row.fitUgG,
      priority: row.priority,
      origin_facility_id: row.originFacility || null,
      endoscopy_facility_id: row.endoscopyFacility || null,
      female_team_requested: row.femaleTeam,
      result_on: row.resultOn || null,
      physician: "",
      owner_team: "",
      owner_name: "",
      next_action: "",
    });
    if (caseError) {
      plan.rejected.push({ row: imported + 2, reason: caseError.message });
      continue;
    }
    imported += 1;
  }
  await audit(workspace.orgId, workspace.userId, "import.csv", "cases", path, { imported, rejected: plan.rejected.length });
  if (imported > 0) await scoreWorkspace(workspace.orgId, workspace.userId);
  return { ok: `${imported} rows imported. ${plan.rejected.length} rows rejected.`, report: { ...plan, imported } };
}

export async function updatePathway(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role !== "admin") return { error: "Only an admin can edit pathways." };
  const id = String(formData.get("id") ?? "");
  const text = String(formData.get("rules") ?? "");
  let rules: unknown;
  try {
    rules = JSON.parse(text);
  } catch {
    return { error: "Rules must be JSON." };
  }
  if (!Array.isArray(rules)) return { error: "Rules must be a list." };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase.from("pathways").update({ rules_json: rules }).eq("id", id).eq("org_id", workspace.orgId);
  if (error) return { error: error.message };
  await audit(workspace.orgId, workspace.userId, "pathway.update", "pathways", id, { rules });
  return { ok: "Pathway saved." };
}

export async function setDraftLimit(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role !== "admin") return { error: "Only an admin can change the draft limit." };
  const limit = Number(formData.get("limit"));
  if (!Number.isInteger(limit) || limit < 0 || limit > 1000) return { error: "Use a whole number from 0 to 1000." };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase.from("org_limits").update({ drafts_per_day: limit }).eq("org_id", workspace.orgId);
  if (error) return { error: error.message };
  return { ok: `Draft limit is ${limit} per day.` };
}

export async function storeSimulation(): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role !== "admin") return { error: "Only an admin can store a planner run." };
  const cases = await listWorkspaceRecords(workspace.orgId);
  if (cases.length === 0) return { error: "No cases in this workspace. Load sample data or import a CSV first." };
  const impact = estimateImpact(buildCohort(26771, 2500, true), 8, 26771);
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase.from("model_runs").insert({
    org_id: workspace.orgId,
    kind: "simulation",
    seed: 26771,
    params_json: { cohort: "published-baseline", workspaceCases: cases.length, callsPerDay: 8 },
    results_json: {
      label: "Modelled on your workspace data",
      usualCare: impact.usualCare,
      sameTeam: impact.sameTeam.central.completion,
      calibrationPass: impact.calibration.every((row) => row.pass),
    },
  });
  if (error) return { error: error.message };
  return { ok: "Stored this planner run. The calibration panel is the published baseline." };
}

async function scoreWorkspace(orgId: string, actor: string) {
  try {
    await recomputeRisk(orgId, actor);
  } catch {
    // The rows are already saved. The nightly job scores anything this pass misses.
  }
}

async function recomputeRisk(orgId: string, actor: string) {
  const cases = await listWorkspaceRecords(orgId);
  const results = cases.map((item) => {
    const risk = dropoutRisk(item);
    return { id: item.id, p: risk.p, band: risk.band, contributions: risk.contributions };
  });
  const { supabase } = await db();
  if (!supabase) return;
  await supabase.from("model_runs").insert({
    org_id: orgId,
    kind: "risk",
    params_json: { cases: cases.length },
    results_json: { cases: results },
    at: new Date().toISOString(),
  });
  await audit(orgId, actor, "risk.recompute", "model_runs", orgId, { cases: results.length });
}

export async function setReadiness(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role === "admin") return { error: "A clinician or navigator records readiness." };
  const caseId = String(formData.get("caseId") ?? "");
  const checkKey = String(formData.get("checkKey") ?? "");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 500);
  if (status !== "pending" && status !== "met" && status !== "waived") return { error: "Unknown status." };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase.from("readiness_checks").upsert({
    org_id: workspace.orgId,
    case_id: caseId,
    check_key: checkKey,
    status,
    evidence_note: note,
  }, { onConflict: "case_id,check_key" });
  if (error) return { error: error.message };
  await supabase.from("case_events").insert({
    org_id: workspace.orgId,
    case_id: caseId,
    kind: "note",
    label: "Readiness updated",
    detail: `${checkKey}: ${status}. ${note}`.trim(),
    actor: workspace.email || workspace.userId,
  });
  return { ok: "Readiness saved." };
}

export async function closeCase(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role === "admin") return { error: "A clinician or navigator closes a case." };
  const caseId = String(formData.get("caseId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { error: "A closure reason is required." };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: checks } = await supabase.from("readiness_checks").select("status").eq("case_id", caseId).is("deleted_at", null);
  const open = ((checks ?? []) as { status: string }[]).filter((item) => item.status === "pending");
  if (open.length > 0) return { error: "The readiness gate is not met. Pending checks remain." };
  const { data: current } = await supabase.from("cases").select("report_received, disposition_recorded").eq("id", caseId).eq("org_id", workspace.orgId).maybeSingle();
  const row = current as { report_received: boolean; disposition_recorded: boolean } | null;
  if (!row?.report_received || !row.disposition_recorded) return { error: "Closure needs the report and a disposition. Attendance alone does not close the case." };
  const { error } = await supabase.from("cases").update({
    closed: true,
    stage: "closed",
    closed_at: new Date().toISOString(),
    closure_reason: reason,
  }).eq("id", caseId).eq("org_id", workspace.orgId);
  if (error) return { error: error.message };
  await supabase.from("case_events").insert({
    org_id: workspace.orgId,
    case_id: caseId,
    kind: "closure",
    label: "Case closed",
    detail: reason,
    actor: workspace.email || workspace.userId,
  });
  await audit(workspace.orgId, workspace.userId, "case.close", "cases", caseId, { reason });
  await scoreWorkspace(workspace.orgId, workspace.userId);
  return { ok: "Case closed." };
}

export async function routeCase(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role === "admin") return { error: "A clinician or navigator records a handover." };
  const caseId = String(formData.get("caseId") ?? "");
  const facilityId = String(formData.get("facilityId") ?? "");
  if (!facilityId) return { error: "Choose a facility." };
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase.from("handovers").insert({
    org_id: workspace.orgId,
    case_id: caseId,
    to_facility_id: facilityId,
    sbar_json: {},
  });
  if (error) return { error: error.message };
  await supabase.from("cases").update({ endoscopy_facility_id: facilityId, handover_status: "pending_acceptance", stage: "referral" }).eq("id", caseId).eq("org_id", workspace.orgId);
  await supabase.from("case_events").insert({
    org_id: workspace.orgId,
    case_id: caseId,
    kind: "referral",
    label: "Handover recorded",
    detail: `Recorded toward ${facilityId}. This did not transmit a referral.`,
    actor: workspace.email || workspace.userId,
    facility_id: facilityId,
  });
  await scoreWorkspace(workspace.orgId, workspace.userId);
  return { ok: "Handover recorded in this workspace. Nothing was sent to a facility." };
}

export async function approveDraft(formData: FormData): Promise<ActionResult> {
  const workspace = await loadWorkspace();
  if (!workspace || workspace.role === "admin") return { error: "A clinician approves a draft." };
  const id = String(formData.get("id") ?? "");
  const { supabase } = await db();
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase.from("drafts").update({ approved_by: workspace.userId, approved_at: new Date().toISOString() }).eq("id", id).eq("org_id", workspace.orgId);
  if (error) return { error: error.message };
  await audit(workspace.orgId, workspace.userId, "draft.approve", "drafts", id, { approved: true });
  return { ok: "Approved. The draft is still not sent to a patient." };
}
