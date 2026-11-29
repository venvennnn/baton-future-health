import { accountsEnabled } from "@/lib/accounts/flag";
import { AS_OF } from "@/lib/types";
import { daysBetween } from "@/lib/dates";
import { createServerSupabase } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import type { Role } from "@/lib/session";

export const ORG_COOKIE = "baton_org";
export type MembershipRole = "admin" | "clinician" | "navigator";

export interface WorkspaceContext {
  userId: string;
  email: string;
  orgId: string;
  orgName: string;
  role: MembershipRole;
  shellRole: Role;
  orgs: { id: string; name: string; role: MembershipRole }[];
  overdue: number;
  pathwayName: string;
  configured: boolean;
}

export async function loadWorkspace(): Promise<WorkspaceContext | null> {
  if (!accountsEnabled()) return null;
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const { data: memberships } = await supabase.from("memberships").select("org_id, role").is("deleted_at", null);
  const rows = (memberships ?? []) as { org_id: string; role: MembershipRole }[];
  if (rows.length === 0) return null;
  const { data: organisations } = await supabase.from("organisations").select("id, name").in("id", rows.map((row) => row.org_id)).is("deleted_at", null);
  const names = new Map(((organisations ?? []) as { id: string; name: string }[]).map((item) => [item.id, item.name]));
  const orgs = rows.flatMap((row) => {
    const name = names.get(row.org_id);
    if (!name) return [];
    return [{ id: row.org_id, name, role: row.role }];
  });
  if (orgs.length === 0) return null;
  const store = await cookies();
  const preferred = store.get(ORG_COOKIE)?.value;
  const current = orgs.find((item) => item.id === preferred) ?? orgs[0];
  const { data: openCases } = await supabase.from("cases").select("result_on").eq("org_id", current.id).eq("closed", false).is("deleted_at", null);
  const overdue = ((openCases ?? []) as { result_on: string | null }[]).filter((item) => item.result_on && daysBetween(item.result_on, AS_OF) > 14).length;
  const { data: pathway } = await supabase.from("pathways").select("name, test").eq("org_id", current.id).eq("pathway_key", "colorectal").is("deleted_at", null).maybeSingle();
  const pathwayRow = pathway as { name: string; test: string } | null;
  return {
    userId: user.id,
    email: user.email ?? "",
    orgId: current.id,
    orgName: current.name,
    role: current.role,
    shellRole: current.role === "admin" ? "admin" : "user",
    orgs,
    overdue,
    pathwayName: pathwayRow ? `${pathwayRow.name} · ${pathwayRow.test}` : current.name,
    configured: true,
  };
}
