import { acceptInvite } from "@/lib/workspace/actions";
import { accountsEnabled } from "@/lib/accounts/flag";
import { createServerSupabase } from "@/lib/supabase/server";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  if (!accountsEnabled()) notFound();
  const { token } = await params;
  const { error } = await searchParams;
  const supabase = await createServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <h1 className="text-2xl font-extrabold">Accept invite</h1>
        <p className="mt-2 text-sm">Sign in with the invited email first.</p>
        <Link href={`/account/login?next=/invite/${token}`} className="mt-4 inline-block font-semibold text-blue-800">Log in</Link>
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-2xl font-extrabold">Accept invite</h1>
      <p className="mt-2 text-sm text-slate-700">Signed in as {user.email}. The invite is accepted only if that email matches.</p>
      {error ? <p className="mt-2 text-sm text-red-800">{error}</p> : null}
      <form action={acceptInvite} className="mt-4">
        <input type="hidden" name="token" value={token} />
        <button type="submit" className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">Accept and open the workspace</button>
      </form>
    </main>
  );
}
