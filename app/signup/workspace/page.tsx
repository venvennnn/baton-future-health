import { WorkspaceNameForm } from "@/components/workspace/forms";
import { accountsEnabled } from "@/lib/accounts/flag";
import { loadWorkspace } from "@/lib/workspace/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";

export default async function NameWorkspacePage() {
  if (!accountsEnabled()) notFound();
  const existing = await loadWorkspace();
  if (existing) redirect("/cases");
  const supabase = await createServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) redirect("/account/login?next=/signup/workspace");
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-extrabold">Name your workspace</h1>
      <p className="text-sm text-slate-700">You will be the admin. Colorectal, breast, and cervical pathways are copied from the built-in requirements. No cases are added until you import or load the sample cohort.</p>
      <WorkspaceNameForm />
    </main>
  );
}
