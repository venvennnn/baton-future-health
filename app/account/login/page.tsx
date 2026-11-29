import { SignInForm } from "@/components/workspace/forms";
import { accountsEnabled } from "@/lib/accounts/flag";
import { supabasePublicEnv } from "@/lib/supabase/env";
import Link from "next/link";
import { notFound } from "next/navigation";

export default function AccountLoginPage() {
  if (!accountsEnabled()) notFound();
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-extrabold">Log in</h1>
      <SignInForm configured={Boolean(supabasePublicEnv())} />
      <Link href="/signup" className="text-sm font-semibold text-blue-800">Create a workspace</Link>
      <Link href="/" className="text-sm text-slate-600">Looking for the demo? Open demo</Link>
    </main>
  );
}
