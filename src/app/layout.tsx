import {rollout} from "@/lib/server/rollout";
import { headers } from "next/headers";
import { connection } from "next/server";
import { settings } from "@/lib/server/settings";
import { Brand } from "@/components/brand";
import { AppShell, PilotInfo } from "@/components/app-shell";
import { LockKeyhole } from "lucide-react";
import { Navigation } from "@/components/navigation";
import { OfflineSupport } from "@/components/install";
import "./globals.css";

export const viewport = { themeColor:"#ffffff", width: "device-width", initialScale: 1, viewportFit:"cover" as const, interactiveWidget:"resizes-content" as const };

export const metadata = {
  title: { default: "AfterHours · NSUT", template: "%s · AfterHours" },
  icons: { icon: "/ah2/brand/symbol.svg", apple:"/ah2/brand/icon-180.png" },
  applicationName:"AfterHours",
  appleWebApp:{capable:true,title:"AfterHours",statusBarStyle:"default"},
  robots: { index: false, follow: false }
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection();
  const config = settings();
  // Mirror /profile's existing redirect only on the configured pilot host.
  const accountShortcut = !!config && (await headers()).get("host")===new URL(config.origin).host;
  return (
    <html lang="en">
      <head><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" /></head>
      <body>
        <AppShell accountShortcut={accountShortcut} features={config?rollout():undefined}>
          <header className="masthead">
            <a href="/" className="wordmark" aria-label="AfterHours home">
              <Brand />
            </a>
            <div className="account">
              {config ? <PilotInfo/> : <span className="closed"><LockKeyhole aria-hidden size={15}/>Registration closed</span>}

            </div>
          </header>

          {children}
          <Navigation market={!!config&&rollout().market}/>
          <OfflineSupport />
        </AppShell>
      </body>
    </html>
  );
}
