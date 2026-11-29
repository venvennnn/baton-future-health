import { CaseBoard } from "@/components/case-board";
import { WorkspaceBoard, WorkspaceEmptyBoard } from "@/components/workspace/screens";
import { listWorkspaceRecords } from "@/lib/data/supabase-source";
import { resolveSource } from "@/lib/data/resolve";
import { requireRole } from "@/lib/guard";
import { redirect } from "next/navigation";

export default async function CasesPage() {
  const resolved = await resolveSource();
  if (resolved.kind === "anonymous") redirect("/account/login?next=/cases");
  if (resolved.kind === "workspace") {
    if (resolved.role === "admin") redirect("/facilities");
    const cases = await listWorkspaceRecords(resolved.orgId);
    if (cases.length === 0) return <WorkspaceEmptyBoard canLoadSample={false} />;
    return <WorkspaceBoard orgId={resolved.orgId} />;
  }
  await requireRole("user");
  return <CaseBoard />;
}
