"use client";

import { switchOrg } from "@/lib/workspace/actions";

export function WorkspaceSwitcher({ orgs, orgId }: { orgs: { id: string; name: string }[]; orgId: string }) {
  if (orgs.length < 2) return null;
  return (
    <form action={switchOrg}>
      <label className="text-xs font-semibold text-slate-600">
        Workspace
        <select name="orgId" defaultValue={orgId} className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" onChange={(event) => event.currentTarget.form?.requestSubmit()}>
          {orgs.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
        </select>
      </label>
    </form>
  );
}
