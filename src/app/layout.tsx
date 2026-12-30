import {features} from "@/shinzo/flags"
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
import "../shinzo/shell.css";
import "../shinzo/theme.css";

export const viewport = { themeColor:"#ffffff", width: "device-width", initialScale: 1, viewportFit:"cover" as const, interactiveWidget:"resizes-content" as const };

export const metadata = {
  title: { default: "Shinzo · NSUT", template: "%s · Shinzo" },
  icons: { icon: "/shinzo/icon-32.png", apple:"/shinzo/icon-180.png" },
  applicationName:"Shinzo", description:"Dates, plans & campus buzz.", openGraph:{title:"Shinzo · NSUT",description:"Open Shinzo to see this campus conversation."},
  appleWebApp:{capable:true,title:"Shinzo",statusBarStyle:"default"},
  robots: { index: false, follow: false }
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection();
  const config = settings();
  // Mirror /profile's existing redirect only on the configured pilot host.
  const accountShortcut = !!config && (await headers()).get("host")===new URL(config.origin).host;
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.webmanifest"/>
        <meta name="apple-mobile-web-app-capable" content="yes"/>
      </head>
      <body>
        <AppShell accountShortcut={accountShortcut} features={config?{...rollout(),...features()}:undefined}>
          <header className="masthead">
            <a href="/" className="wordmark" aria-label="Shinzo home">
              <Brand />
            </a>
            <div className="account">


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
