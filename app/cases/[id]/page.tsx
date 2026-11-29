import { CaseRecord } from "@/components/case-record";
import { WorkspaceCase } from "@/components/workspace/screens";
import { accountsEnabled } from "@/lib/accounts/flag";
import { CASES, getCase } from "@/lib/cases";
import { resolveSource } from "@/lib/data/resolve";
import { requireRole } from "@/lib/guard";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export function generateStaticParams() {
  return CASES.map((item) => ({ id: item.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const item = getCase(id);
  if (item) return { title: `${item.id} · ${item.name} · Baton` };
  if (!accountsEnabled()) return { title: "Case not found · Baton" };
  return { title: `${id} · Baton` };
}

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resolved = await resolveSource();
  if (resolved.kind === "anonymous") redirect(`/account/login?next=/cases/${id}`);
  if (resolved.kind === "workspace") {
    if (resolved.role === "admin") redirect("/facilities");
    return <WorkspaceCase orgId={resolved.orgId} externalId={id} canWrite />;
  }
  await requireRole("user");
  if (!getCase(id)) notFound();
  return <CaseRecord caseId={id} />;
}
