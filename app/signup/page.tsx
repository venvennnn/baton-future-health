import { SignUpForm } from "@/components/workspace/forms";
import { accountsEnabled } from "@/lib/accounts/flag";
import { supabasePublicEnv } from "@/lib/supabase/env";
import Link from "next/link";
import { notFound } from "next/navigation";

export default function SignUpPage() {
  if (!accountsEnabled()) notFound();
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-extrabold">Create a workspace</h1>
      <SignUpForm configured={Boolean(supabasePublicEnv())} />
      <Link href="/account/login" className="text-sm font-semibold text-blue-800">Already confirmed? Log in</Link>
      <Link href="/" className="text-sm text-slate-600">Open demo</Link>
    </main>
  );
}
