import "server-only";
import { pilotOrigin } from "@/lib/pilot-origin";

export function settings() {
  const url = process.env.SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const origin = process.env.AH_ORIGIN ?? "";
  const email = process.env.AH_TEST_EMAIL?.trim().toLowerCase();
  const hosted = process.env.AH_HTTPS;
  if (!pilotOrigin(origin, hosted)) return null;
  if (hosted && (process.env.NODE_ENV !== "production" ||
      (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") ||
      process.env.IS_PULL_REQUEST === "true" ||
      !url.startsWith("https://"))) return null;
  if (process.env.AH_MODE !== "staging" || !key || !secret || !email ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co$|^http:\/\/127\.0\.0\.1:\d+$/.test(url)) return null;
  return { url, key, secret, origin, email };
}
