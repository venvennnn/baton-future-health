import { accountsEnabled, WORKSPACE_BANNER } from "@/lib/accounts/flag";
import { notFound } from "next/navigation";

export default function TermsPage() {
  if (!accountsEnabled()) notFound();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-10 text-sm text-slate-800">
      <h1 className="text-2xl font-extrabold text-slate-950">Terms</h1>
      <p>{WORKSPACE_BANNER}</p>
      <p>Workspaces are for synthetic or de-identified records. Do not upload names, Emirates ID, phone numbers, email addresses, passport numbers, or any other identifier.</p>
      <p>Drafts are not sent to a patient. A clinician approval records a decision in the workspace audit log. It does not transmit a message.</p>
      <p>The demo on this site is separate. It does not read or write a workspace.</p>
    </main>
  );
}
