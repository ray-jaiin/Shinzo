import { pilotRequest, sessionFlags } from "@/lib/pilot-origin";
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { settings } from "./settings";

export const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export const fail = (error: string, status = 400) => reply({ error }, status);

// Keep the privileged client on the server, behind the existing request and account checks.
export function privileged() {
  const { url, secret } = settings()!;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function allowed(req: Request) {
  const s = settings();
  return !!s && pilotRequest(req,s.origin);
}

export async function session(readOnly = false) {
  const { url, key, origin } = settings()!;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions: { name: "ah-session", ...sessionFlags(origin) },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: changes => {
        if (!readOnly) for (const { name, value, options } of changes) jar.set(name, value, {...options,...sessionFlags(origin)});
      }
    }
  });
}

export async function member(readOnly = false) {
  const s = settings();
  if (!s) return null;
  const db = await session(readOnly);
  const [{data:{user},error},access]=await Promise.all([db.auth.getUser(),db.rpc("ah_eligible")]);
  if (error || !user?.email_confirmed_at || user.email?.toLowerCase() !== s.email) return null;

  if (access.error || access.data !== true) return null;
  return { db, id: user.id, verifiedEmail:user.email! };
}

export async function clearSession() {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name === "ah-session" || name.startsWith("ah-session.") || name.startsWith("ah-session-"))
      jar.set(name, "", {...sessionFlags(settings()!.origin), maxAge:0});
  }
}

// Section reads use the same server session for all three checks. RLS limits
// this query to the owner. Reject mismatches even if an extra policy is added.
export async function sectionAccess(readOnly=false,withProfile=false){
  const s=settings()
  if(!s)return null
  const db=await session(readOnly)
  const [verified,access,profile]=await Promise.all([
    db.auth.getUser(),db.rpc("ah_eligible"),
    withProfile?db.from("ah_profiles").select("user_id,complete").maybeSingle():null
  ])
  const user=verified.data.user
  if(verified.error||!user?.email_confirmed_at||user.email?.toLowerCase()!==s.email||
     access.error||access.data!==true)return null
  if(profile?.data&&profile.data.user_id!==user.id)return null
  return {id:user.id,complete:profile?.data?.complete===true,failed:!!profile?.error}
}
