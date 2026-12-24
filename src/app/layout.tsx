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
  icons: { icon: "/ah.svg", apple:"/afterhours-apple.png" },
  applicationName:"AfterHours",
  appleWebApp:{capable:true,title:"AfterHours",statusBarStyle:"default"},
  robots: { index: false, follow: false }
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <html lang="en">
      <head><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" /></head>
      <body>
        <AppShell>
          <header className="masthead">
            <a href="/" className="wordmark" aria-label="AfterHours home">
              <Brand />
            </a>
            <div className="account">
              {settings() ? <PilotInfo/> : <span className="closed"><LockKeyhole aria-hidden size={15}/>Registration closed</span>}

            </div>
          </header>

          {children}
          <Navigation />
          <OfflineSupport />
        </AppShell>
      </body>
    </html>
  );
}
