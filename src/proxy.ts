import { trustedHost, sessionFlags } from "@/lib/pilot-origin";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { settings } from "@/lib/server/settings";

// Only the private route needs proactive refresh. APIs validate independently.
export async function proxy(req: NextRequest) {
  const config = settings();
  if (config?.origin.startsWith("https:") && !trustedHost(req.headers,config.origin))
    return new NextResponse("Use the approved pilot address.",{status:403,headers:{"Cache-Control":"private, no-store"}});
  if (["/profile","/access"].includes(req.nextUrl.pathname)) return NextResponse.next();
  if (!config && ["/","/dating","/events","/wall","/market"].includes(req.nextUrl.pathname)) return NextResponse.next();
  if (!config || req.headers.get("host") !== new URL(config.origin).host)
    return NextResponse.redirect(new URL("/profile",req.url));
  let response = NextResponse.next({request:req});
  const db = createServerClient(config.url,config.key,{
    cookieOptions: { name:"ah-session", ...sessionFlags(config.origin) },
    cookies:{
      getAll:()=>req.cookies.getAll(),
      setAll(changes) {
        changes.forEach(c=>req.cookies.set(c.name,c.value));
        response=NextResponse.next({request:req});
        changes.forEach(c=>response.cookies.set(c.name,c.value,{...c.options,...sessionFlags(config.origin)}));
      }
    }
  });
  // Refresh cookies only. Never authorise a request with a local session
  // value. Both section pages await sectionAccess (getUser + RLS + eligibility)
  // and every API and media request independently verifies membership.
  const section=["/","/wall","/events","/account","/market","/dating"].includes(req.nextUrl.pathname);
  if(section)await db.auth.getSession();
  else await db.auth.getUser();
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
export const config = {matcher:["/","/profile","/access","/admin","/activity","/account","/dating","/events","/wall","/market"]};
