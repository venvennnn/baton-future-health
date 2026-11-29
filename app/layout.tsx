import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";
import { WalkthroughProvider } from "@/components/walkthrough";
import { accountsEnabled } from "@/lib/accounts/flag";
import { getSession } from "@/lib/session-cookie";
import { loadWorkspace } from "@/lib/workspace/context";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Noto_Naskh_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--font-naskh",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Baton — screening follow-up",
  description: "Synthetic demonstration of screening follow-up, facility waits, and policy scenarios.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const role = session?.role ?? null;
  const workspace = !role && accountsEnabled() ? await loadWorkspace() : null;
  const accountSurface = !role && accountsEnabled() && (await headers()).get("x-baton-surface") === "account";
  const shellRole = workspace?.shellRole ?? role;
  return (
    <html lang="en">
      <body className={`${jakarta.variable} ${naskh.variable} font-sans antialiased`}>
        <Providers>
          <WalkthroughProvider role={workspace ? null : role}>
            <Shell
              role={shellRole}
              workspace={workspace ? { orgId: workspace.orgId, orgName: workspace.orgName, orgs: workspace.orgs, overdue: workspace.overdue, pathwayName: workspace.pathwayName } : null}
              accountBanner={accountSurface}
            >
              {children}
            </Shell>
          </WalkthroughProvider>
        </Providers>
      </body>
    </html>
  );
}
