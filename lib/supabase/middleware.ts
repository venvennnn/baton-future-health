import { accountsEnabled } from "@/lib/accounts/flag";
import { SESSION_COOKIE, readSessionToken } from "@/lib/session";
import { sessionSecret } from "@/lib/session-secret";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublicEnv } from "./env";

const ACCOUNT_PUBLIC = [/^\/signup$/, /^\/account\/login$/, /^\/account\/auth\//, /^\/terms$/, /^\/privacy$/, /^\/invite\//];

function accountRedirect(request: NextRequest, pathname: string) {
  const forwarded = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const host = /^[A-Za-z0-9.-]+(?::\d+)?$/.test(forwarded) ? forwarded : request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const url = new URL("/account/login", `${proto}://${host}`);
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

/**
 * Runs only when accounts are enabled and the request has no demo session cookie.
 * A demo cookie is left for the existing middleware, which never calls Supabase.
 */
export async function accountMiddleware(request: NextRequest): Promise<NextResponse | null> {
  if (!accountsEnabled()) return null;
  if (request.cookies.get(SESSION_COOKIE)?.value) return null;

  const { pathname } = request.nextUrl;
  const protectedDemo = pathname === "/cases" || pathname.startsWith("/cases/") || pathname === "/facilities" || pathname === "/simulator" || pathname === "/governance" || pathname === "/settings" || pathname.startsWith("/w/");
  const accountPublic = ACCOUNT_PUBLIC.some((pattern) => pattern.test(pathname));
  if (!protectedDemo && !accountPublic && pathname !== "/account/logout") return null;

  const env = supabasePublicEnv();
  if (!env) {
    if (protectedDemo) return accountRedirect(request, pathname);
    if (accountPublic) {
      request.headers.set("x-baton-surface", "account");
      return NextResponse.next({ request });
    }
    return null;
  }

  request.headers.set("x-baton-surface", "account");
  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(items) {
        for (const item of items) request.cookies.set(item.name, item.value);
        response = NextResponse.next({ request });
        for (const item of items) response.cookies.set(item.name, item.value, item.options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (protectedDemo && !data.user) return accountRedirect(request, pathname);
  if (accountPublic || data.user) return response;
  return null;
}

export async function requestHasDemoSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  return Boolean(await readSessionToken(token, sessionSecret()));
}
