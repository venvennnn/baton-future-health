import { Bottlenecks } from "@/components/bottlenecks";
import { WorkspaceFacilities } from "@/components/workspace/screens";
import { resolveSource } from "@/lib/data/resolve";
import { requireRole } from "@/lib/guard";
import { redirect } from "next/navigation";

export default async function FacilitiesPage() {
  const resolved = await resolveSource();
  if (resolved.kind === "anonymous") redirect("/account/login?next=/facilities");
  if (resolved.kind === "workspace") {
    if (resolved.role !== "admin") redirect("/cases");
    return <WorkspaceFacilities orgId={resolved.orgId} />;
  }
  await requireRole("admin");
  return <Bottlenecks />;
}
