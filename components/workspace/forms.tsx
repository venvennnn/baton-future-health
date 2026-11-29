"use client";

import { signIn, signUp, sendMagicLink, createWorkspace, inviteMember, importCases, loadSample, updatePathway, setDraftLimit, storeSimulation, setReadiness, closeCase, routeCase, approveDraft, type ActionResult } from "@/lib/workspace/actions";
import { WORKSPACE_BANNER } from "@/lib/accounts/flag";
import { csvTemplate } from "@/lib/import/csv";
import { useActionState, useState } from "react";

function Notice({ state }: { state: ActionResult }) {
  if (state.error) return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>;
  if (state.ok) return <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{state.ok}</p>;
  return null;
}

function useForm(action: (formData: FormData) => Promise<ActionResult>) {
  return useActionState(async (_previous: ActionResult, formData: FormData) => action(formData), {} as ActionResult);
}

export function SignUpForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useForm(signUp);
  if (!configured) return <p className="text-sm text-slate-700">Accounts need NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY on the server. Nothing was created.</p>;
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Notice state={state} />
      <label className="text-sm font-semibold">Email<input name="email" type="email" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      <label className="text-sm font-semibold">Password<input name="password" type="password" minLength={8} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">{pending ? "Sending…" : "Create account"}</button>
      <p className="text-xs text-slate-600">Email confirmation is required. {WORKSPACE_BANNER}</p>
    </form>
  );
}

export function SignInForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useForm(signIn);
  const [magic, magicAction, magicPending] = useForm(sendMagicLink);
  if (!configured) return <p className="text-sm text-slate-700">Accounts need the Supabase URL and anon key. The demo login is unchanged.</p>;
  return (
    <div className="flex flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-3">
        <Notice state={state} />
        <label className="text-sm font-semibold">Email<input name="email" type="email" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm font-semibold">Password<input name="password" type="password" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">{pending ? "Signing in…" : "Log in"}</button>
      </form>
      <form action={magicAction} className="flex flex-col gap-3 border-t border-slate-200 pt-4">
        <Notice state={magic} />
        <label className="text-sm font-semibold">Email for a magic link<input name="email" type="email" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <button type="submit" disabled={magicPending} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">{magicPending ? "Sending…" : "Email me a link"}</button>
      </form>
    </div>
  );
}

export function WorkspaceNameForm() {
  const [state, formAction, pending] = useForm(createWorkspace);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Notice state={state} />
      <label className="text-sm font-semibold">Workspace name<input name="name" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">Create workspace</button>
      <p className="text-xs text-slate-600">{WORKSPACE_BANNER}</p>
    </form>
  );
}

export function InviteForm() {
  const [state, formAction, pending] = useForm(inviteMember);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Notice state={state} />
      <label className="text-sm font-semibold">Email<input name="email" type="email" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
      <label className="text-sm font-semibold">Role
        <select name="role" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
          <option value="clinician">Clinician</option>
          <option value="navigator">Navigator</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">Create invite</button>
    </form>
  );
}

export function ImportForm() {
  const [state, formAction, pending] = useForm(importCases);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Notice state={state} />
      <p className="text-sm text-slate-700">{WORKSPACE_BANNER}</p>
      <a className="text-sm font-semibold text-blue-800" href="/api/import/template">Download CSV template</a>
      <label className="text-sm font-semibold">CSV<input name="file" type="file" accept=".csv,text/csv" required className="mt-1 block text-sm" /></label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
        <span>I confirm this file is synthetic or de-identified and contains no identifiable patient information.</span>
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">{pending ? "Importing…" : "Import"}</button>
      {state.report ? (
        <div className="text-sm">
          <p>{state.report.imported} imported, {state.report.rejected.length} rejected.</p>
          <ul className="mt-2 list-disc pl-5">
            {state.report.rejected.map((row) => <li key={`${row.row}-${row.reason}`}>Row {row.row}: {row.reason}</li>)}
          </ul>
        </div>
      ) : null}
      <p className="text-xs text-slate-500">Template columns: {csvTemplate().trim()}</p>
    </form>
  );
}

export function SampleButton() {
  const [state, formAction, pending] = useForm(async () => loadSample());
  return (
    <form action={formAction}>
      <Notice state={state} />
      <button type="submit" disabled={pending} className="mt-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">{pending ? "Loading…" : "Load sample data"}</button>
    </form>
  );
}

export function PathwayForm({ id, rules }: { id: string; rules: string }) {
  const [state, formAction, pending] = useForm(updatePathway);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <Notice state={state} />
      <input type="hidden" name="id" value={id} />
      <textarea name="rules" defaultValue={rules} rows={6} className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs" />
      <button type="submit" disabled={pending} className="self-start rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">Save pathway</button>
    </form>
  );
}

export function LimitForm({ limit }: { limit: number }) {
  const [state, formAction, pending] = useForm(setDraftLimit);
  return (
    <form action={formAction} className="flex items-end gap-2">
      <Notice state={state} />
      <label className="text-sm font-semibold">Drafts per day<input name="limit" type="number" min={0} max={1000} defaultValue={limit} className="mt-1 block w-28 rounded-lg border border-slate-300 px-3 py-2" /></label>
      <button type="submit" disabled={pending} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Save</button>
    </form>
  );
}

export function StoreRunButton() {
  const [state, formAction, pending] = useForm(async () => storeSimulation());
  return (
    <form action={formAction}>
      <Notice state={state} />
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">Store this run</button>
    </form>
  );
}

export function ReadinessForm({ caseId, checkKey }: { caseId: string; checkKey: string }) {
  const [state, formAction, pending] = useForm(setReadiness);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="caseId" value={caseId} />
      <input type="hidden" name="checkKey" value={checkKey} />
      <select name="status" className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
        <option value="pending">Pending</option>
        <option value="met">Met</option>
        <option value="waived">Waived</option>
      </select>
      <input name="note" placeholder="Evidence note" className="rounded-lg border border-slate-300 px-2 py-1 text-sm" />
      <button type="submit" disabled={pending} className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold">Save</button>
      <Notice state={state} />
    </form>
  );
}

export function CloseForm({ caseId }: { caseId: string }) {
  const [state, formAction, pending] = useForm(closeCase);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="caseId" value={caseId} />
      <input name="reason" placeholder="Closure reason" className="rounded-lg border border-slate-300 px-2 py-1 text-sm" />
      <button type="submit" disabled={pending} className="self-start rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">Close case</button>
      <Notice state={state} />
    </form>
  );
}

export function RouteForm({ caseId, facilities }: { caseId: string; facilities: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useForm(routeCase);
  if (facilities.length === 0) return <p className="text-sm text-slate-600">No facilities are recorded for this workspace.</p>;
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="caseId" value={caseId} />
      <select name="facilityId" className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
        {facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name}</option>)}
      </select>
      <button type="submit" disabled={pending} className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold">Record handover</button>
      <Notice state={state} />
    </form>
  );
}

export function DraftButton({ caseId }: { caseId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-3 flex flex-wrap items-center gap-2 text-sm"
      action={async (formData) => {
        setPending(true);
        setMessage(null);
        const response = await fetch("/api/drafts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ case_id: caseId, kind: formData.get("kind"), language: formData.get("language") }),
        });
        const body = (await response.json()) as { error?: string; source?: string };
        setPending(false);
        setMessage(body.error ?? (body.source === "model" ? "AI draft saved. Reload to read it." : "Template draft saved. Reload to read it."));
      }}
    >
      <select name="kind" className="rounded-lg border border-slate-300 px-2 py-1">
        <option value="teach_back">Teach-back</option>
        <option value="sbar">SBAR</option>
      </select>
      <select name="language" className="rounded-lg border border-slate-300 px-2 py-1">
        <option value="en">English</option>
        <option value="ar">Arabic</option>
      </select>
      <button type="submit" disabled={pending} className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold">{pending ? "Drafting…" : "Draft"}</button>
      {message ? <p className="text-xs text-slate-700">{message}</p> : null}
    </form>
  );
}

export function ApproveForm({ id }: { id: string }) {
  const [state, formAction, pending] = useForm(approveDraft);
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">Approve</button>
      <Notice state={state} />
    </form>
  );
}
