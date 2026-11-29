import { SimulatorView } from "@/components/simulator-view";
import { WorkspacePlanner } from "@/components/workspace/screens";
import { resolveSource } from "@/lib/data/resolve";
import { requireRole } from "@/lib/guard";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Capacity planning · Baton" };

export default async function SimulatorPage() {
  const resolved = await resolveSource();
  if (resolved.kind === "anonymous") redirect("/account/login?next=/simulator");
  if (resolved.kind === "workspace") {
    if (resolved.role !== "admin") redirect("/cases");
    return <WorkspacePlanner orgId={resolved.orgId} />;
  }
  await requireRole("admin");
  return <SimulatorView />;
}
