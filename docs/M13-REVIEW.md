# AfterHours · 13A · 24 December 2026

## Where we are

Local HTTPS rehearsal only. No deployment, new account, remote repository, purchase, external login, SQL, or change to access expiry. No new dependencies. The source ZIP is a private development checkpoint. Keep it separate from your working folder. Do not extract it on top of the app. Use the single installer.

## Handover reconciliation

The 73-entry handover contained 16 chapters, five originals including the 14-part blueprint, 12 records and 40 reference screens. Chapters 00 and 14 govern continuation. Historical instructions and screenshots do not prove live state. Of 149 fingerprints in 05, 148 matched screens.zip byte for byte. Substituting the documented development bind address 127.0.0.1 for the laptop's 0.0.0.0 alone reproduced the remaining package.json hash. Retained the laptop version. Use production start on loopback for private laptop testing. The dev server can be visible to the network.

All 12 migration digests in 06 matched the uploaded SQL. The final two are 20261224114340 and 20261224114700. Never replay the superseded 20261224101703 admin migration. The uploaded test report and milestone review docs agree with the handover. DEVELOPMENT, README and WINDOWS-SETUP differ between archives. Retained the laptop files and treated older setup instructions as historical. The handover adds hosted observations which require new checks. No fresh access to the hosted project or its users.

Latest rules retained from 02–04 and 07–15 include white/violet four-tab UI, named Wall, aggregate Scene attendance, optional dating with three photos, two prompts, per-field sharing and private introductions until a mutual match. No change to the 2 MB photo limit, ten IST likes, blocking, sole owner or self-review prohibition. In-app simulations stay development-only. Polling remains in place. No new users, dating review exceptions or permission renewals. Deletion processing, evidence retention, independent founder review and multi-user acceptance are separate open items.

## Laptop checkpoint

Start from AfterHours-MAIN FOLDER with Owner already installed. Stop the server with Ctrl+C. Save the installer beside package.json. Run one command at a time in PowerShell and stop on an error.

1. Run `node .\\AfterHours-M13A.cjs`. A sibling folder ending in -before-https-m13a holds the original changed files.
2. Run `npm run check`. Leave .env.local as it is.
3. Run `npm run start`. Use the exact configured laptop URL, normally http://localhost:3000. Visit /admin without a practice query. Confirm the real dashboard appears after sign-in. Never send a screenshot with names, reports, codes or keys.
4. To undo, stop the server, run `node .\\AfterHours-M13A.cjs rollback`, then rebuild with `npm run build` before starting again. Local rollback does not change Supabase.

## Before any external connection

The handover records the pilot, moderator and administrator access ending on 30 December 2026 at 12:52:38 PM IST. Check all three and the owner binding privately in after-hours-staging before connecting a host. Verify registration is off, anonymous sign-ins are off, the existing SMTP service still works, all migrations are reconciled and storage remains private. Stop on expiry or unexplained differences. Obtain approval for any renewal or change. No provider has been selected.

For a private rehearsal only, Render Free is a candidate if a full site access gate and the proxy contract below can be verified at zero cost. Free services sleep after 15 minutes, with startup delays and monthly limits. Do not add a card, trial, paid gate, domain or upgrade. Vercel Hobby requires personal or non-commercial eligibility. Recheck provider terms, request limits, region, build memory, log redaction and spending before a decision. See https://render.com/docs/free and https://vercel.com/legal/terms. A public URL with a private sign-in still exposes the shell. Require a separate approved outer gate before publishing. If unavailable, stop for a decision.

## Deployment contract for a later approved rehearsal

Use an empty private repository and a reviewed allowlist of src, public, review (required imports), package.json, package-lock.json, next.config.ts, tsconfig.json, postcss.config.mjs, .gitignore and .nvmrc. Never upload the working folder wholesale. Keep migration history, docs and tests in the private development archive. Exclude local env files, dumps, demos, installers, backups, build output, credentials, screenshots and archives. Review tracked history and secrets independently. Disable PR deployments and automatic releases.

Use Node 24, npm ci, npm run build. For a managed Node runtime only, use `node node_modules/next/dist/bin/next start --hostname 0.0.0.0 --port "$PORT"` behind the host's protected edge. Keep local start unchanged. First validate with closed mode and no real keys. Require a trusted TLS terminator with no direct backend access that overwrites protocol and host forwarding headers. Reject alternate names, missing or ambiguous forwarded protocol and foreign origins. App header checks cannot establish proxy trust on their own. Do not trust caller-supplied forwarding headers. Check provider logs omit cookies, credentials and private payloads. Keep /api/health a public-content diagnostic only.

Only after approval and initial isolation checks, supply server-only runtime variables to the designated service, never a preview. Keep AH_MODE=staging, add AH_HTTPS=enabled and set AH_ORIGIN to the exact lower-case HTTPS origin with no trailing slash, path, port, wildcard, query or credentials. Use the existing AH_TEST_EMAIL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY privately. Never prefix them NEXT_PUBLIC_. No secrets in chat. A numeric OTP must use the existing account. Keep Supabase signups disabled. No migration needed. Confirm a foreign host, wrong scheme, signed-out visitor, stale cookie and expired grant all fail before real use.

## Real device acceptance still required

Test on Safari over Wi-Fi and cellular with laptop off. Check Mail switching and OTP, refresh, home-screen installation, cold start, deep links, safe areas, keyboard, rotation, photo restrictions, offline retry, logout in two tabs and Back. Test a signed-out admin link. Record OS and results without student data. No real beta invites until separate approval. If any privacy check fails take the deployment offline and revoke its runtime access before investigation.
