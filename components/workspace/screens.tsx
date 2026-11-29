import { ApproveForm, CloseForm, DraftButton, ImportForm, InviteForm, LimitForm, PathwayForm, ReadinessForm, RouteForm, SampleButton, StoreRunButton } from "@/components/workspace/forms";
import { RiskPill } from "@/components/risk-pill";
import { SimulatorView } from "@/components/simulator-view";
import { leakage } from "@/lib/leakage";
import { kpis } from "@/lib/analytics";
import { listWorkspaceRecords, workspaceCaseByExternalId } from "@/lib/data/supabase-source";
import { dropoutRisk } from "@/lib/risk";
import { createServerSupabase } from "@/lib/supabase/server";
import { STAGE_LABEL } from "@/lib/types";
import { ADHICS_TODO, WORKSPACE_BANNER } from "@/lib/accounts/flag";
import Link from "next/link";

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-8">
      <h1 className="text-2xl font-extrabold text-slate-950">{title}</h1>
      <p className="text-sm text-slate-700">{body}</p>
    </main>
  );
}

export async function WorkspaceBoard({ orgId }: { orgId: string }) {
  const cases = await listWorkspaceRecords(orgId);
  if (cases.length === 0) return null;
  const metrics = kpis(cases);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8">
      <h1 className="text-2xl font-extrabold text-slate-950">Case board</h1>
      <p className="text-sm text-slate-600">{metrics.open} open · {metrics.overdue} overdue · {WORKSPACE_BANNER}</p>
      <ul className="divide-y rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        {cases.map((item) => {
          const risk = dropoutRisk(item);
          return (
            <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <Link href={`/cases/${item.id}`} className="font-bold text-slate-950">{item.id}</Link>
                <p className="text-xs text-slate-600">{item.name} · {STAGE_LABEL[item.stage]} · {item.fitUgG ? `FIT ${item.fitUgG} µg/g` : "FIT not recorded"}</p>
              </div>
              <RiskPill risk={risk} />
            </li>
          );
        })}
      </ul>
    </main>
  );
}

export function WorkspaceEmptyBoard({ canLoadSample }: { canLoadSample: boolean }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-8">
      <h1 className="text-2xl font-extrabold text-slate-950">Case board</h1>
      <p className="text-sm text-slate-700">No cases in this workspace. Import a CSV from Settings, or load the synthetic sample cohort.</p>
      {canLoadSample ? <SampleButton /> : <p className="text-sm text-slate-600">An admin can load the sample cohort.</p>}
    </main>
  );
}

export async function WorkspaceCase({ orgId, externalId, canWrite }: { orgId: string; externalId: string; canWrite: boolean }) {
  const found = await workspaceCaseByExternalId(orgId, externalId);
  if (!found) return <Empty title="Case not in this workspace" body="That id is not in the current workspace." />;
  const supabase = await createServerSupabase();
  const [{ data: checks }, { data: facilities }, { data: drafts }, { data: runs }] = await Promise.all([
    supabase ? supabase.from("readiness_checks").select("check_key, status, evidence_note").eq("case_id", found.id).is("deleted_at", null) : Promise.resolve({ data: [] }),
    supabase ? supabase.from("facilities").select("facility_key, name, daily_slots").eq("org_id", orgId).is("deleted_at", null) : Promise.resolve({ data: [] }),
    supabase ? supabase.from("drafts").select("id, kind, language, body, source, approved_at").eq("case_id", found.id).is("deleted_at", null).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase ? supabase.from("model_runs").select("results_json").eq("org_id", orgId).eq("kind", "risk").order("at", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
  ]);
  const risk = dropoutRisk(found.record);
  const stored = ((runs ?? []) as { results_json: { cases?: { id: string; contributions: { label: string; points: number }[] }[] } }[])[0];
  const why = stored?.results_json.cases?.find((item) => item.id === externalId)?.contributions ?? risk.contributions;
  const buckets = leakage([found.record]);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8">
      <p className="text-xs font-semibold text-amber-800">{WORKSPACE_BANNER}</p>
      <h1 className="text-2xl font-extrabold">{found.record.id}</h1>
      <p className="text-sm text-slate-700">{found.record.name} · {STAGE_LABEL[found.record.stage]} · <RiskPill risk={risk} /></p>
      <section>
        <h2 className="font-bold">Why</h2>
        {why.length === 0 ? <p className="text-sm text-slate-600">No contributing factors for this case.</p> : (
          <ul className="mt-2 text-sm">{why.map((item) => <li key={item.label}>{item.label} {item.points >= 0 ? "+" : ""}{item.points.toFixed(0)} pts</li>)}</ul>
        )}
      </section>
      <section>
        <h2 className="font-bold">Leakage class</h2>
        <p className="text-sm text-slate-700">{buckets.find((item) => item.count > 0)?.label ?? "Not classified from the recorded events."}</p>
      </section>
      <section>
        <h2 className="font-bold">Readiness gate</h2>
        {((checks ?? []) as { check_key: string; status: string; evidence_note: string }[]).length === 0 ? <p className="text-sm text-slate-600">No readiness checks recorded.</p> : null}
        <ul className="mt-2 flex flex-col gap-2">
          {((checks ?? []) as { check_key: string; status: string; evidence_note: string }[]).map((check) => (
            <li key={check.check_key} className="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-100">
              <p className="font-semibold">{check.check_key} · {check.status}</p>
              {check.evidence_note ? <p className="text-slate-600">{check.evidence_note}</p> : null}
              {canWrite ? <ReadinessForm caseId={found.id} checkKey={check.check_key} /> : null}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-bold">Routing</h2>
        {canWrite ? <RouteForm caseId={found.id} facilities={((facilities ?? []) as { facility_key: string; name: string }[]).map((item) => ({ id: item.facility_key, name: item.name }))} /> : <p className="text-sm text-slate-600">Clinicians and navigators record handovers.</p>}
      </section>
      <section>
        <h2 className="font-bold">Closure lock</h2>
        {found.record.closed ? <p className="text-sm">Closed. {found.record.closurePendingReason ?? ""}</p> : canWrite ? <CloseForm caseId={found.id} /> : <p className="text-sm text-slate-600">Clinicians and navigators can close a case once the gate is met.</p>}
      </section>
      <section>
        <h2 className="font-bold">Drafts</h2>
        <p className="text-xs text-slate-600">Nothing is sent until a clinician approves it. Approval still does not send the message.</p>
        {((drafts ?? []) as { id: string; kind: string; source: string; body: string; approved_at: string | null }[]).length === 0 ? <p className="mt-2 text-sm text-slate-600">No drafts yet.</p> : null}
        <ul className="mt-2 flex flex-col gap-3">
          {((drafts ?? []) as { id: string; kind: string; source: string; body: string; approved_at: string | null }[]).map((draft) => (
            <li key={draft.id} className="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-100">
              <p className="font-semibold">{draft.kind} · {draft.source === "model" ? "AI draft" : "Template draft"}</p>
              <p className="mt-2 whitespace-pre-wrap">{draft.body}</p>
              {draft.approved_at ? <p className="mt-2 text-xs text-emerald-800">Approved {draft.approved_at}</p> : canWrite ? <ApproveForm id={draft.id} /> : null}
            </li>
          ))}
        </ul>
        {canWrite ? <DraftButton caseId={found.record.id} /> : null}
      </section>
    </main>
  );
}

export async function WorkspaceFacilities({ orgId }: { orgId: string }) {
  const supabase = await createServerSupabase();
  const { data } = supabase
    ? await supabase.from("facilities").select("name, daily_slots, queue, open_booking_age_days").eq("org_id", orgId).is("deleted_at", null)
    : { data: [] };
  const rows = (data ?? []) as { name: string; daily_slots: number | null; queue: number | null; open_booking_age_days: number | null }[];
  if (rows.length === 0) return <Empty title="Facilities" body="No facilities are recorded for this workspace." />;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8">
      <h1 className="text-2xl font-extrabold">Facilities</h1>
      <table className="w-full text-left text-sm">
        <thead><tr className="text-xs uppercase text-slate-500"><th className="py-2">Facility</th><th>Daily slots</th><th>Queue</th><th>Open booking age</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t">
              <td className="py-2">{row.name}</td>
              <td>{row.daily_slots === null ? "Not recorded" : row.daily_slots}</td>
              <td>{row.queue === null ? "Not recorded" : row.queue}</td>
              <td>{row.open_booking_age_days === null ? "Not recorded" : row.open_booking_age_days}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

export async function WorkspacePlanner({ orgId }: { orgId: string }) {
  const cases = await listWorkspaceRecords(orgId);
  if (cases.length === 0) return <Empty title="Capacity planning" body="No cases in this workspace. Load sample data or import a CSV before running the planner." />;
  return (
    <div>
      <p className="mx-auto mt-6 max-w-7xl px-4 text-sm font-semibold text-blue-900">Modelled on your workspace data. The calibration panel stays on the published Almansoori and Coronado baseline. Workspace cases: {cases.length}.</p>
      <div className="mx-auto max-w-7xl px-4"><StoreRunButton /></div>
      <SimulatorView />
    </div>
  );
}

export async function WorkspaceGovernance({ orgId }: { orgId: string }) {
  const supabase = await createServerSupabase();
  const { data } = supabase
    ? await supabase.from("audit_log").select("action, entity, entity_id, at").eq("org_id", orgId).order("at", { ascending: false }).limit(20)
    : { data: [] };
  const rows = (data ?? []) as { action: string; entity: string; entity_id: string | null; at: string }[];
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <h1 className="text-2xl font-extrabold">Governance</h1>
      <p className="text-sm text-slate-700">{ADHICS_TODO}</p>
      <h2 className="font-bold">Audit log</h2>
      {rows.length === 0 ? <p className="text-sm text-slate-600">No audit entries yet.</p> : (
        <ul className="text-sm">{rows.map((row) => <li key={`${row.at}-${row.action}`}>{row.at} · {row.action} · {row.entity} {row.entity_id ?? ""}</li>)}</ul>
      )}
    </main>
  );
}

export async function WorkspaceSettings({ orgId }: { orgId: string }) {
  const supabase = await createServerSupabase();
  if (!supabase) return <Empty title="Settings" body="Supabase is not configured." />;
  const [{ data: pathways }, { data: limits }, { count }] = await Promise.all([
    supabase.from("pathways").select("id, name, test, rules_json").eq("org_id", orgId).is("deleted_at", null),
    supabase.from("org_limits").select("drafts_per_day").eq("org_id", orgId).maybeSingle(),
    supabase.from("drafts").select("id", { count: "exact", head: true }).eq("org_id", orgId).gte("created_at", new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString()),
  ]);
  const limit = (limits as { drafts_per_day: number } | null)?.drafts_per_day ?? 0;
  const used = count ?? 0;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <h1 className="text-2xl font-extrabold">Settings</h1>
      <p className="text-sm font-semibold text-amber-800">{WORKSPACE_BANNER}</p>
      <section>
        <h2 className="font-bold">Data import</h2>
        <ImportForm />
        <SampleButton />
      </section>
      <section>
        <h2 className="font-bold">Invites</h2>
        <InviteForm />
      </section>
      <section>
        <h2 className="font-bold">Draft quota</h2>
        <p className="text-sm text-slate-700">{Math.max(limit - used, 0)} of {limit} drafts left today.</p>
        <LimitForm limit={limit} />
      </section>
      <section>
        <h2 className="font-bold">Pathways</h2>
        {((pathways ?? []) as { id: string; name: string; test: string; rules_json: unknown }[]).map((pathway) => (
          <div key={pathway.id} className="mt-3">
            <p className="font-semibold">{pathway.name} · {pathway.test}</p>
            <PathwayForm id={pathway.id} rules={JSON.stringify(pathway.rules_json, null, 2)} />
          </div>
        ))}
      </section>
    </main>
  );
}
