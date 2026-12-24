import { allowed, clearSession, fail, member, privileged, reply, session } from "@/lib/server/session";
import { settings } from "@/lib/server/settings";
import { campusEmail, validCode } from "@/lib/validation";

export async function POST(req: Request) {
  if (!allowed(req)) return fail("Registration is closed or this address is not the configured pilot site.", 403);
  if (!req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 2048) return fail("Invalid request.");
  const data = await req.json().catch(() => null);
  try {
    const db = await session();
    if (data?.action === "logout") {
      let revoked = false;
      try { revoked = !(await db.auth.signOut({ scope: "local" })).error; }
      finally { await clearSession(); }
      return reply({ revoked });
    }
    const email = campusEmail(data?.email);
    if (!email) return fail("Use a valid @nsut.ac.in student email.");
    const sending = data.action === "send";
    if (email !== settings()!.email || data.adult !== true)
      return fail("Only the approved adult tester can sign in.", 403);
    if (!sending && (data.action !== "verify" || !validCode(data.code)))
      return fail("Enter the numeric code from your latest email.");
    const limit = await privileged().rpc("ah_attempt", { address: email, sending });
    if (limit.error) return fail("Check the staging database setup.", 503);
    if (!limit.data) return fail(sending
      ? "Wait at least 60 seconds before resending. Check that your pilot approval is current."
      : "Too many attempts or approval expired. Wait 10 minutes before trying again.", 429);
    if (sending) {
      const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: !settings()!.origin.startsWith("https:") } });
      if (error) return error.status === 429 ? fail("Email limit reached. Please wait before retrying.", 429)
        : fail("Couldn’t send the code. Check staging approval and email settings.", 502);
      return reply({ sent: true });
    }
    const { data: verified, error } = await db.auth.verifyOtp({ email, token: data.code, type: "email" });
    if (error || !verified.session) return fail(error?.status === 429
      ? "Too many attempts. Wait before trying again."
      : "That code is invalid, expired or already used. Request a new code.", 401);
    if (!(await member())) {
      await db.auth.signOut({scope:"local"});
      await clearSession();
      return fail("Access has not been approved.", 403);
    }
    return reply({ verified: true });
  } catch {
    return fail("The authentication service is unavailable. Try again.", 503);
  }
}
