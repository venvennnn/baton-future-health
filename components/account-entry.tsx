"use client";

import { accountsEnabled } from "@/lib/accounts/flag";
import Link from "next/link";

const link = "rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-medium text-slate-800 shadow-sm transition hover:bg-slate-50";

/** Rendered only when NEXT_PUBLIC_ENABLE_ACCOUNTS is exactly "true". */
export function AccountEntry() {
  if (!accountsEnabled()) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Link href="/signup" className={link}>Create a workspace</Link>
      <Link href="/account/login" className={link}>Log in</Link>
    </div>
  );
}
