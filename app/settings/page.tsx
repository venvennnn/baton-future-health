import { IllnessSettings } from "@/components/illness-settings";
import { WorkspaceSettings } from "@/components/workspace/screens";
import { resolveSource } from "@/lib/data/resolve";
import { requireRole } from "@/lib/guard";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Illness requirements · Baton" };

export default async function SettingsPage() {
  const resolved = await resolveSource();
  if (resolved.kind === "anonymous") redirect("/account/login?next=/settings");
  if (resolved.kind === "workspace") {
    if (resolved.role !== "admin") redirect("/cases");
    return <WorkspaceSettings orgId={resolved.orgId} />;
  }
  await requireRole("admin");
  return <IllnessSettings />;
}
