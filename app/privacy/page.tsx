import { accountsEnabled, ADHICS_TODO, WORKSPACE_BANNER } from "@/lib/accounts/flag";
import { notFound } from "next/navigation";

export default function PrivacyPage() {
  if (!accountsEnabled()) notFound();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-10 text-sm text-slate-800">
      <h1 className="text-2xl font-extrabold text-slate-950">Privacy</h1>
      <p>{WORKSPACE_BANNER}</p>
      <p>Account email and a hashed password are stored by Supabase Auth. Workspace rows (cases, events, drafts, facilities, pathways, audit entries, model runs) are stored in Postgres for that organisation. CSV files are stored in a private Storage bucket under the organisation id.</p>
      <p>The Gemini API key stays on the server. A draft request sends only the selected case facts, not the whole workspace.</p>
      <p>The demo keeps its data in the application bundle and in this browser. It does not use Supabase.</p>
      <p>{ADHICS_TODO}</p>
    </main>
  );
}
