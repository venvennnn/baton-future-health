import { accountsEnabled } from "@/lib/accounts/flag";
import { getSession } from "@/lib/session-cookie";
import type { Role } from "@/lib/session";
import { demoSource } from "./demo-source";
import { loadWorkspace } from "@/lib/workspace/context";

export type ResolvedSource =
  | { kind: "demo"; role: Role | null; source: typeof demoSource }
  | { kind: "anonymous" }
  | {
      kind: "workspace";
      orgId: string;
      role: "admin" | "clinician" | "navigator";
      shellRole: Role;
      userId: string;
    };

/**
 * Demo cookies always win, and they do not open a Supabase client.
 * With accounts off, the result is always the demo source.
 */
export async function resolveSource(): Promise<ResolvedSource> {
  const demo = await getSession();
  if (demo || !accountsEnabled()) return { kind: "demo", role: demo?.role ?? null, source: demoSource };
  const workspace = await loadWorkspace();
  if (!workspace) return { kind: "anonymous" };
  return {
    kind: "workspace",
    orgId: workspace.orgId,
    role: workspace.role,
    shellRole: workspace.shellRole,
    userId: workspace.userId,
  };
}
