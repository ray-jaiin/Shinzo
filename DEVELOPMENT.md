# Development log · 22 December 2026

The founder's ten milestones govern delivery. The attached 14-part blueprint governs product behaviour. Each stage requires tests and founder approval before proceeding.

| Stage | Status | Scope |
| --- | --- | --- |
| 1 | Approved by founder on Windows | Project, live diagnostic, private domain configuration and tests |
| 2 | Awaiting founder review of 2.1 | Shared layout, responsive navigation and closed previews |
| 3 | Local pilot passed, hosted check pending | Supabase Auth, email code, direct API restrictions, 18+ and membership checks |
| 4 | Local pilot passed, founder review pending | Owner profiles, drafts, visibility preferences and private media |
| 5 | Pending | Separate opt-in dating, controlled discovery, hidden likes, database-enforced 10 per IST day |
| 6 | Pending | Atomic mutual matches, active-match text chat, unmatch |
| 7 | Pending | Personal and verified society events, controlled interest lists, join approvals |
| 8 | Pending | Named Wall posts, one-level replies, voting, polls, images |
| 9 | Pending | Notifications, moderation queues, admin permissions, audit and appeals |
| 10 | Pending | Security review, retention and legal review, PWA install tests, real devices, deployment |

## Decisions and open issues

- The founder confirmed @nsut.ac.in. No wildcard or other domain is enabled. Mailbox control alone does not establish age, identity or current enrolment. Use manual eligibility approval in staging. Decide the public verification process before launch. Apply the 18+ rule to all sections.
- No live Supabase project or service key. No accounts, posts, events or sample profiles. No production deployment or installable PWA yet.
- Resolve the early-admin requirement by keeping development private. Add blocking and reporting alongside each interaction, with working moderator access before any student pilot. Never allow routine private chat browsing by admins.
- Before Dating, define what resets a previous like and whether paused matches remain active. Before Events, specify visibility for invite-only lists and organiser access after a block. Share links must require eligibility.
- Tests on a local database do not certify hosted Auth, Storage, Realtime or API policies. Test these boundaries as they are added. Repeat dependency checks before deployment.

## Milestone 1 inventory

All files below are new. Paths start in the extracted project folder. Generated packages, builds and test output are excluded.

- `.gitignore`
- `.nvmrc`
- `DEVELOPMENT.md`
- `README.md`
- `components.json`
- `e2e/setup.spec.ts`
- `next-env.d.ts`
- `next.config.ts`
- `package-lock.json`
- `package.json`
- `playwright.config.ts`
- `postcss.config.mjs`
- `src/app/api/health/route.ts`
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/server-check.tsx`
- `src/components/ui/button.tsx`
- `src/lib/utils.ts`
- `supabase/migrations/20261222000100_access_foundation.sql`
- `supabase/migrations/20261222000200_confirmed_domain.sql`
- `tests/access.test.mjs`
- `tsconfig.json`

## Local results

- Node 24.24.0 on Linux. Clean npm ci from a populated package cache succeeded. Development server returned HTTP 200 at / and /api/health.
- TypeScript, production build and 5 database tests passed. npm audit reported zero known vulnerabilities during this run.
- 5 Playwright tests passed using a separate Chromium 158 binary via CHROMIUM_PATH after the workspace launcher failed and the default browser download was unavailable. Verified 320, 768 and 1440 pixel widths, keyboard retry, delayed response and recovery from a failed request.
- Founder confirmed the original Windows setup and Server online result. No physical mobile, Safari or hosted Supabase verification yet. Next.js may generate AGENTS.md and update next-env.d.ts when first run.

## Midnight Social · visual revision after Milestone 1

The founder approved Milestone 1 on Windows. Review this visual update before starting Milestone 2. The original diagnostic remains the only interactive feature. Registration stays closed. The campus illustration is original generated artwork, not a photograph or an actual student profile.

### Shared design decisions

- Use #FFF9F2 for the canvas and #17233B for ink, night scenes and navigation. Reserve #FF765E with navy text for primary actions. Use lighter coral on dark artwork. Pair every status colour with text.
- Use local DM Sans for headings and controls. Reserve italic Instrument Serif for a short expressive phrase. Use 24–32 px corner radii for large surfaces, 16–24 px gaps and at least 48 px height for the primary action. Preserve keyboard focus and honour reduced motion.
- Future welcome and profile screens should share the sunset mark and cream background. Keep optional dating activation separate. The three experience names on the current screen are descriptive text.
- Future Dating uses coral and lavender, with opt-in photo cards and explicit Pass and Like controls alongside swiping. Events uses amber dates and posters with separate Interested and Going actions. The Wall uses mint, readable post text and clear voting and reply controls. No screens or content for these modules have been added.

### Update inventory

Changed files
- src/app/page.tsx
- src/app/globals.css
- src/app/server-check.tsx (presentation only)
- src/components/ui/button.tsx
- DEVELOPMENT.md

Added files
- public/campus.webp
- public/fonts/dm-sans.woff2
- public/fonts/instrument-serif.woff2
- public/fonts/dm-sans-LICENSE.txt
- public/fonts/instrument-serif-LICENSE.txt

To apply the update on Windows, stop the development server with Ctrl+C. Extract the update ZIP in a separate folder. Copy src, public and DEVELOPMENT.md together into the original folder containing package.json. Merge folders and replace matching files. Keep the existing node_modules. In that folder's address bar enter cmd, press Enter and run `npm run dev`. Open the Local address, refresh, wait for Server online, and use Check again to refresh the time. See README.md for full testing instructions.

### Revision verification

TypeScript and the production build passed. Five database and five browser tests passed, including retry, keyboard activation and loading. Chromium viewport checks at 320, 390, 761, 768, 981, 1280 and 1440 pixels showed no horizontal overflow. Moved the mobile art lower to separate the moon from The Wall. Founder approved the Midnight Social design in Chrome. Physical device and Safari checks remain pending.

## Milestone 2 · UI foundation and navigation

The approved sunset logo, local fonts, campus artwork and palette carry over. The three section labels moved from the home artwork to persistent navigation. The logo links home, where the live server check remains available. The profile icon opens a privacy overview.

- /dating, /events and /wall are separate URLs with active-link feedback, browser history and expandable explanations. Visiting Dating does not activate anything.
- /profile is informational. No registration, account creation, sign-in, student inputs, analytics, or sample activity were added. The preview pages are public if the server is exposed. Keep development local. They contain no student records.
- The shared layout includes a section loading indicator and an error boundary with retry. Motion respects the reduced-motion preference. The setup test now takes the header's new keyboard tab sequence into account.
- Existing dependencies and database migrations are unchanged. Milestone 3 stays pending explicit approval and decisions on verifying age and enrolment.

### Apply to the approved Midnight Social project

Stop the running server with Ctrl+C. Extract the update separately. Copy src, e2e and DEVELOPMENT.md into the existing project folder containing package.json. Merge folders and replace matching files. Keep public and node_modules. In the project folder address bar type cmd and press Enter.

Run the development server.

```bat
npm run dev
```

Open the Local link. Visit all three destinations, expand a question and refresh the page. Verify that Back and Forward work. Open My profile and return using the logo. Confirm that Server online appears and Check again updates the time. Narrow the browser and scroll to check that content can move above the bottom navigation. Registration should remain closed throughout.

For automated checks follow README.md. Stop the development server first. The browser suite now includes navigation tests in addition to the original server checks.

### Milestone 2 inventory

Updated files
- DEVELOPMENT.md
- e2e/setup.spec.ts
- src/app/globals.css
- src/app/layout.tsx
- src/app/page.tsx

New files
- e2e/navigation.spec.ts
- src/app/template.tsx
- src/app/loading.tsx
- src/app/error.tsx
- src/app/dating/page.tsx
- src/app/events/page.tsx
- src/app/wall/page.tsx
- src/app/profile/page.tsx
- src/components/navigation.tsx
- src/components/section-preview.tsx

### Milestone 2 verification

The production build, TypeScript, five database tests and eleven Chromium tests passed. Navigation tests covered 320, 390, 768 and 1440 px widths, keyboard use, active routes, Back, Forward, refresh and local-only read requests. A 1280 × 750 regression check covers the server status after moving navigation into its own row. Physical phones, Safari and the section-level error fallback have not been independently tested. Awaiting founder review.

## Milestone 2.1 · Brand and UI refinement

The founder is reviewing Milestone 2. Do not begin authentication until approval. No data collection, new dependencies, database changes, registration, or social content in this revision.

- The new lowercase wordmark uses drawn letters and a joined f and t. The desktop lockup is horizontal. The narrow layout stacks the words. The standalone coral ah symbol doubles as the favicon. Use the inverse option on Brand for dark surfaces.
- Rendezvous (Connect, coral paired stars) retains /dating. The Scene (Discover, amber pass) retains /events. The Wall (Express, mint layered board) retains /wall. The profile icon and logo still point to /profile and /.
- Homepage shortcuts explain each experience. The original campus.webp stays unchanged. Desktop section banners give the group more height and anchor the artwork near the ledge. Phones place the picture below the heading. The photograph-free preview uses the same illustrated group throughout.
- The section routes are informational. No student accounts, profiles, event listings or posts exist here. The favicon is not an installable PWA.

### Windows update from Milestone 2

Stop the local server with Ctrl+C. Extract AFTER-HOURS-M2.1-Update.zip separately. Copy public, src, e2e and DEVELOPMENT.md into the original project beside package.json. Merge directories and replace matching files. Retain the existing campus image, fonts, node_modules and all other files.

In File Explorer click the project address bar, type cmd and press Enter. Run this command.

```bat
npm run dev
```

Open the Local address in Chrome. Use Ctrl+Shift+R. Check the logo, three navigation labels, artwork, FAQs, profile, back and forward, refresh and live timestamp. Try a phone width with F12 then Ctrl+Shift+M. For automated tests stop the server and follow README.md.

### Milestone 2.1 inventory

New files
- public/ah.svg
- src/components/brand.tsx
- src/components/experiences.tsx

Updated files
- DEVELOPMENT.md
- e2e/navigation.spec.ts
- e2e/setup.spec.ts
- src/app/globals.css
- src/app/layout.tsx
- src/app/page.tsx
- src/app/dating/page.tsx
- src/app/events/page.tsx
- src/app/wall/page.tsx
- src/app/profile/page.tsx
- src/components/navigation.tsx
- src/components/section-preview.tsx

### Milestone 2.1 verification

Production build and TypeScript passed. All five local database tests passed. Chromium layout measurements on 11 page and viewport combinations from 320 to 1920 px found no horizontal overflow or overlap between navigation and the scrolling region. Checked the desktop and phone wordmarks on cream and navy. Short screens require scrolling for the FAQs and home shortcuts. The image is intentionally cropped differently across sizes. Original art and fonts are unchanged.

Remaining checks include physical phones, Safari, and forcing the section error boundary. The health request retry is tested separately. No hosted Supabase or authentication testing in this stage.

All 13 Playwright tests passed on the final build, including logo and homepage links, favicon, focus, routes and active states, profile, FAQ expansion and collapse, history, direct entry and reload, health timestamp changes, retry and loading. Awaiting founder approval.

## Consolidated 2.1, 3 and 4 revision · 22 December 2026

The founder authorised one combined cycle. This entry supersedes earlier logo and closed-preview notes. Keep registration closed by default. No Milestone 5 work started.

- Recreated the supplied infinity ah reference with vector curves and a custom lowercase wordmark. The raster cannot establish the exact original outlines, typeface or gradient stops. Review on both backgrounds. The earlier crop and section fixes are included.
- Added local-only staging settings, Supabase email codes, server cookies, session checks, throttling and approval expiry. Migration 003 restricts Auth project-wide. Use an isolated test project only. Manual 18+ and current enrolment approval is required before testing.
- Added three-step onboarding, drafts, editing, private processed portraits and future sharing preferences. Migration 004 provides owner-only profile and media access. Active preferences do not publish anything. Photos save independently of text.
- Public section previews and the health check remain available. No public accounts, public profiles or new social features enabled.
- See WINDOWS-SETUP.md for setup and revocation, UPDATE-FILES.md for the cumulative inventory and TEST-REPORT.md for the checks and limitations.

Pending founder review, original vector comparison if available, hosted test email delivery, real device checks, production eligibility policy, deletion and retention workflow and release security review.

## 23 December 2026 · Shared interface review

The current design brief is docs/AfterHours-Development-Prompt.md. Use it across milestones. This is a design checkpoint before further backend work. The founder reported successful profile reload, edits and repeat login on the earlier build. Recheck those flows on the revised build.

The shared interface uses a 656 px maximum feed, a safe-area-aware bottom row in the viewport shell and a scrollable main region. The unchanged loop.svg sits beside a 19 px DM Sans variable wordmark at weight 850 with −0.035 em tracking and a 7 px gap. The public routes keep their closed descriptions and FAQ. The profile and server diagnostic fixes remain in place. Returning members who continue after verification and new members completing onboarding land on Wall. Direct access to Profile opens the existing account flow. There was no protected deep-link queue in this build.

Launch the isolated design review with node review/build.cjs and open AfterHours-Review.html locally. It uses the same Brand, TabBar, theme, fonts and Lucide assets. It never talks to an API. Its fictional profiles, generated pictures, clock-relative events, votes and messages live outside the Next route tree. Reload resets the simulation. Desktop comparison panels are separate demonstrations. The dating example starts with an opted-in fictional viewer, a prior match and a scripted mutual like. No real approval, live messaging, moderation, hidden-like logic or RSVP storage is added.

For Trending, divide the starting score plus replies by the age in minutes plus 60. Break ties by newest then descending ID. Previews keep the current user's vote from moving a post mid-tap. New and Polls use newest first. Event times use IST and the preview ends events two hours after the start. Confirm the end rule, permission model and retention decisions before persistence.

Existing in-progress Rendezvous work stays in place where already present. No database changes or new live features. After design approval, verify login, drafts, photo privacy and logout, then continue with 5 discovery, 6 mutual matches and chat, 7 Scene, 8 Wall, 9 notifications and moderation, 10 release checks. Each requires founder review.

## 23 December 2026 · Milestone 5, first private discovery build

Founder approved the four-tab shared UI. The local draft was already ahead of the prior installer. The Windows M5 patch includes the previously omitted discovery API, proxy, validation, existing migration for source parity and tests. No SQL must be applied to the existing staging project. Access stays restricted to the configured tester on the trusted laptop origin.

Keep the current pre-match privacy boundary. Two explicitly shared, approved photos, programme, graduation year and a random reference are the only discovery fields. The richer fictional card in the design walkthrough does not authorise wider disclosure. Existing database rules remain in effect. Passed cards can return at midnight IST. Likes stay private and cannot be repeated after the daily allowance resets. Pausing does not clear decisions. Match retention during pause remains a Milestone 6 decision.

The new offline walkthrough reuses Discovery and Preferences, with fictional content only. The real application supports separate setup, bilateral filters, two private uploads, consent and manual review, pause, refresh, pass, like, block and report. No new signup, chat, mutual matching, notification or public deployment. The current block applies in discovery. Reuse the block relationship across future social sections before launch. See docs/M5-REVIEW.md for testing, review procedure, known limits and rollback. Founder acceptance and end-to-end testing remain open.

## 23 December 2026 · Milestone 6 private build

The founder approved the original visual model with three photos and two required prompts. Keep the four-tab navigation. Discovery has five contextual reply controls and retains ordinary Pass and Like. A reply is a private introduction shown only after a mutual like. First name, age and interests have a separate opt-in. Other dating details remain restricted to matches. See docs/M6-REVIEW.md for consent, pause, blocking, review and rollback. It supersedes M5’s two-photo instructions. Staging received the additive conversations tables and an in-place upgrade of the existing server-only function and photo slots. The single profile remained hidden. No changes to login, eligibility or signup settings. Pending founder review, authorised two-account testing and retention decisions before wider use.

## 23 December 2026 · Milestone 6.1 • Rendezvous review

Retained the installed M6 flow and four-tab shell. Added alternating photo and prompt cards, optional captions, a horizontally scrollable facts row and separate display choices for age, height, branch and academic year. This supersedes the combined age and introduction switch. The server filters both discovery and matched profiles. The private dev-only test uses a separate in-memory adapter after normal pilot and campus-profile checks. The user can try it while a real dating profile awaits review. See docs/M61-REVIEW.md. No test accounts were created. Founder acceptance, physical-device testing and a two-person live pilot remain open. Milestone 7 has not started.

## 23 December 2026 · Milestone 7 • Scene private review

The founder accepted Rendezvous M6.1 as the basis for the next milestone. Scene now uses the existing member checks and shell with a separate server-only event function, private covers and a development-only fictional student and organiser test. The newer Yes/No instruction takes precedence over the early public participant list. Only the organiser tools expose request and invitation names. Approval and invite protections include direct links, covers and discussions. Scene does not require dating participation. See docs/M7-REVIEW.md for the fixed two-hour IST rule, operator workflow, rollback and limits. No live society or extra student account was provisioned. Founder review and live multi-user checks remain pending. Milestone 8 has not started.

## 24 December 2026 · M8 · Wall

Continued from Scene. The Wall uses named campus posts, optional images or polls, reversible votes, single-level threaded discussion, protected links, deletion, reporting and mutual hiding on the Wall. The account page explains the two portrait controls. No login, registration, dependency or dating changes. The staging database received the additive 20261223210832_wall migration. Test mode is development-only with a separate offline entry. See docs/M8-REVIEW.md for ranking, limits, operational review and rollback. Founder review and two-account hosted checks remain open. M9 notifications and moderation UI are pending.

## 24 December 2026 · M9 · Notifications and moderation

Added a campus bell and protected activity page for Wall, Scene and safety decisions. Dating alerts remain in Rendezvous. Added message-specific reporting, cross-section blocks, a restricted reviewer queue, assignment, evidence controls, moderation actions, audit logging and student appeals. Profile links to community guidelines and deletion requests. The staging migration 20261223213612_activity did not grant any reviewer role or change the pilot sign-in setup. See docs/M9-REVIEW.md for the operating limits. Reviewers, retention decisions and live testing are pending before a wider pilot. M10 release checks remain separate.

## 24 December 2026 · M10 · Private release checks

- Added an installation manifest and home-screen guidance, icons based on the existing mark, and a production-only registration for the network-only worker. It uses a static connection error screen for failed document navigations. No account responses are saved by the worker.
- Preserved valid shared Wall and Scene destinations through sign-in and profile completion. Launch checks the existing session again. Existing member, server and database guards remain in place.
- Bounded sign-in and profile requests, parallelised independent profile reads and turned off campus portrait sharing before deleting the portrait. No automatic write retries.
- Added 14 operator-only indicators in docs/M10-METRICS.sql. No analytics SDK or additional collection. See docs/M10-REVIEW.md for definitions, installation instructions and remaining checks. No changes to registration, migration history, access grants, credentials or hosting.

## 24 December 2026 · Post-M10 admin dashboard

Added /admin, a server-validated admin API, limited account lookup, social restrictions and restoration, society publishing permissions, a private dating review and an operator action timeline. Reused the M9 reports and appeals queue. Added an isolated HTML preview and development practice view. See docs/ADMIN-REVIEW.md for the checklist, access checks, deployment and rollback.

Migration 20261224101703_admin_dashboard.sql is staged locally. Two confirmation windows expired and the project remained at M9 schema version 20261223213612, which M10 also uses. No live roles, credentials, registrations or data were changed. The installer applies only local files.

## 24 December 2026 · Sole owner access

The earlier pending admin setup is superseded. Both admin migrations are now applied to after-hours-staging. The confirmed owner has the only moderation and dashboard grants, limited to the existing pilot window. No registration, Auth, pilot expiry, storage or dating approval changes were made. An independent reviewer is still needed for the owner's dating submission.

The private owner table allows one account. The moderator foreign key and existing administrator dependency bind both roles to it. The moderation entry point applies the same eligibility and time checks as the dashboard, including for evidence. Student activity, appeals and requests continue through the original activity implementation. Fictional admin and moderation views inside the app require a current owner check in development. Production ignores practice mode. See docs/ADMIN-REVIEW.md for testing, installation and local rollback.

## 24 December 2026 · M13A local HTTPS rehearsal

Owner baseline from screens.zip. Admin then Owner installed by founder on Windows. Desktop production startup recorded, real dashboard acceptance pending. Handover reconciled in docs/M13-REVIEW.md. No new approval for publication, spending, signup, grants or SQL. No cloud changes. One new optional server variable AH_HTTPS. Hosted auth requires an existing tester. Local OTP and pilot behaviour retained. The real TLS edge and access gate remain unverified.

Ten changed paths for the incremental installer
- .gitignore
- src/lib/pilot-origin.ts
- src/lib/server/settings.ts
- src/lib/server/session.ts
- src/proxy.ts
- src/app/api/auth/route.ts
- tests/https.test.mjs
- docs/M13-REVIEW.md
- DEVELOPMENT.md
- TEST-REPORT.md

Next checkpoint is the founder's laptop /admin check and authorised read-only reconciliation of eligibility and grants. No staff renewal or wider access implied.


## M13F — iPhone sign-in investigation
Laptop sign-in reported working. iPhone Chrome and Safari failed. Send origin only on same-origin API fetches, reject redirects, keep exact server checks. Auth timeout 45s, no automatic retries. P1 password gate, P2 host or HTTPS, P3 absent or null origin, P4 foreign origin or cross-site, N1 transport, T1 timeout. No migration or environment changes. Pending hosted iPhone OTP, profile, sign-out and home screen checks.

## M13G — iPhone Home Screen navigation
Request the existing same-origin manifest with credentials behind the private pilot. Keep root scope and launch URL. No auth, environment or database changes. Pending real iPhone reinstall and navigation checks.

## 25 December 2026 · M13H · iPhone navigation and private pilot checks

Baseline is the founder's M13G update on main, following M13F 95de155. Laptop and phone sign-in reported working. The M13G manifest change alone did not resolve the iPhone close button returning to Rendezvous. Founder requested a combined fix and testing pass. This checkpoint requires physical device acceptance before any wider pilot.

- Keep the current document across ordinary campus links, profile, sign-in continuation, launch, notifications, moderation links and the logo. Preserve true links for modified clicks, direct entry and no-script fallback. Server checks and per-page data reads still apply. No page prefetch or offline store of student data. Failed offline taps offer explicit navigation retry only.
- Pilot details opens from the header on the gated site. It shows M13H, current display mode and a local page-change count. It stores and sends no diagnostic information. Reopening the document resets the count. Signing out deliberately clears the current document. Avoid duplicate redirects from the same tab's sign-out notification.
- Changed src/app/{layout.tsx,page.tsx,globals.css,account/account.tsx,activity/activity.tsx,events/scene.tsx,wall/wall.tsx}, src/components/{navigation.tsx,private-view.ts}, src/lib/destination.ts, DEVELOPMENT.md and TEST-REPORT.md.
- Added src/components/{app-shell.tsx,route-context.ts}, e2e/shell.spec.ts and tests/shell.test.mjs.
- No database, grant, auth provider, registration, environment, hosting plan, package or Render startup changes. Read-only staging review found an owner/pilot expiry of 30 December 2027 at 12:52 IST, superseding the 2026 date in earlier notes. Reason for the difference is unverified. Confirm it was intended before expansion.
- Local Windows order from the main folder with server stopped: node .\AfterHours-M13H.cjs prepare, then git push only after M13H READY. Prepare checks file versions, creates a sibling backup, installs, runs npm run check and the owner gate self-test, then commits only the 16 listed paths. No automatic push. With auto-deploy off, manually deploy the matching commit on the existing Render Free service. Do not run migrations.
- To undo before committing, use node .\AfterHours-M13H.cjs rollback with no later edits. This restores local files only. For a committed release, revert the specific M13H commit on a clean branch, check, push and deploy that revert. For a hosting failure use the previous working protected Render deployment. Keep the gate enabled.
- On the phone, close open browser overlays and relaunch from the existing Home Screen icon. Check App details, all four tabs, profile, bell, deep links, keyboard, rotation, offline retry and return after sign-out. Check admin is denied when signed out. Keep the app private. Multiple-account testing, independent review, retention and public onboarding require separate decisions.


## 27 December 2026 · M14 · Mobile performance and feed navigation

Rachit reported M13H working and approved moving forward. This update builds on the M13H main branch with the existing protected Render web service and after-hours-staging. No live changes were made during development. M14 awaits device acceptance.

- Wall and Scene remember their last list filter, vertical offset and Wall row limit during tab switches. A new authorised feed read must succeed before restoring a list. The new memory contains only numbers and is discarded at the access screen or when the document closes. Existing browser history for threads and event details is preserved. A changed feed or a shorter page can move the apparent reading position.
- Wall author photos and Rendezvous inbox portraits start loading near the visible area. Browsers without the observer load the list normally. A superseded, hidden or abandoned feed read can be cancelled. The previous 15-second deadline still applies. No automatic write retry, private data prefetch or new persistent cache.
- Visual feedback on tab presses, accessible placeholder rows during loading, reduced-motion support and a visible private-pilot button alongside notifications. On the configured pilot host only, Profile taps go straight to the existing protected account route. Direct /profile links and the fallback without JavaScript are retained.
- No changes to accounts, eligibility, OTP, approvals, admin grants, Supabase, migrations, RLS, API routes, private storage, worker, gate, hosting settings or dependencies. Registration stays closed. No spend.
- Updated src/app/activity/activity.css, src/app/dating/conversations.tsx, src/app/events/client.ts, src/app/events/scene.tsx, src/app/globals.css, src/app/layout.tsx, src/app/loading.tsx, src/app/theme.css, src/app/wall/client.ts, src/app/wall/components.tsx, src/app/wall/wall.css, src/app/wall/wall.tsx, src/components/app-shell.tsx, src/lib/scene.ts, src/lib/wall.ts, e2e/shell.spec.ts, DEVELOPMENT.md and TEST-REPORT.md.
- Added src/components/feed-loading.tsx, src/components/feed-return.tsx, src/components/list-portrait.tsx, src/lib/feed.ts and tests/feed.test.mjs.
- From the actual M13H main folder with the local server stopped, run node .\AfterHours-M14.cjs prepare. It verifies the baseline, creates a sibling backup ending in -before-performance-m14, installs, runs npm run check and the owner gate self-test, then commits the 23 paths locally. Push only after M14 READY. Deploy the matching commit manually on the existing Render Free service with its current gate. Do not run SQL or change environment values.
- Before commit, node .\AfterHours-M14.cjs rollback restores unedited release files from that backup. It refuses staged release files. After commit, revert the specific M14 commit on a clean main branch, check and deploy the revert if necessary. For immediate hosted recovery, restore the prior working protected deployment.
- Verify Release M14 on the installed phone. Exercise both sets of filters, tab return with a long feed if available, detail Back, Profile, notifications, sign-out and relaunch. Await founder approval before a new milestone. Wider access, independent review and multi-account testing remain separate decisions.


## 27 December 2026 · M14.1 · Private pilot launch recovery

Founder installed and pushed M14 ee59d96. Render showed Live for that commit. The installed app showed the older worker’s connection fallback. The public health endpoint answered ok at 17:35:44 IST. This establishes reachability at that moment only. The original transport failure is unknown.

Changed public/ah-worker.js to leave online navigation and the HTTP login prompt to the browser. If the device reports offline, keep the uncached fallback for failed document loads. A browser reporting online during a network outage may display its own connection error. No change to API traffic, writes, storage, credentials, gate, Supabase, registrations, hosting or billing. The new worker activates on installation.

Added public/reconnect.html and public/reconnect.js for a static same-site recovery page outside the paths handled by the previous worker. It requests an update of the existing AfterHours worker, with a six-second maximum wait on click. It remains behind the host’s private password check, holds no personal data, takes no credentials and links to /?launch=1. Changed src/components/app-shell.tsx for release identification and e2e/release.spec.ts for native-navigation coverage. Appended DEVELOPMENT.md and TEST-REPORT.md.

Use node .\AfterHours-M14.1.cjs prepare from main beside package.json, then git push only after M14.1 READY. Manually deploy that commit on the existing protected Render service. Confirm /reconnect.html, Open AfterHours, Home Screen cold launch and the Private pilot release on the affected device. Leave registration closed. Await device acceptance before M15.

Before commit, use node .\AfterHours-M14.1.cjs rollback only with unchanged, unstaged patch files. The backup folder ends in -before-recovery-m141. After commit, revert the exact patch commit on a clean main branch, check, push and redeploy if needed. Reverting a server build does not immediately replace an installed service worker.

## 27 December 2026 · M15 · Test campus

Founder reported the M14.1 launch working and requested sample accounts. This update continues main with M14.1, pending founder review. It targets the existing protected staging deployment. New logins, live student data and external publication are outside this milestone.

- Profile → Notifications → Test campus, or the same approved pilot origin at /admin?view=campus. The existing server checks for configured staging, confirmed eligible owner and current ah_admin grant run before loading the campus. The ordinary dashboard and development-only practice routes remain separate. Normal user tabs do not show the switcher. No changes to SQL, permissions, registration, environment, worker, host settings, cost or dependencies.
- The simulation reuses the real Wall, Scene and Rendezvous views and fictional images. Fourteen linked test personas share one memory-only world in the owner’s tab. The top label opens a guide. The name opens a switcher. Profile controls automatic replies, votes and RSVPs, and can reset everything. Do not enter real student information. Unsent drafts are discarded on switches. Refresh, reset or exit discards the simulation. Account links, sessions, private photos and admin rights are never transferred to a fictional student.
- Simulated behaviour includes polls, threads, plans, approvals, matching, introductions, messages, cross-section blocks and a local activity bell. Background responses are scripted. Statistics and example activity are illustrative. The simulator is not a backend conformance test. Reports are simulated only. There is no push delivery or multi-device sync.
- Changed src/app/activity/activity.tsx, src/app/admin/page.tsx, src/app/events/scene.tsx, src/app/wall/{components,wall}.tsx, src/components/app-shell.tsx, src/lib/destination.ts, DEVELOPMENT.md and TEST-REPORT.md.
- Added src/app/admin/{campus.tsx,campus.css,campus-model.ts,campus-wall.ts,campus-scene.ts}, e2e/campus.spec.ts and review/{campus-entry.tsx,build-campus.cjs}. Run node review/build-campus.cjs for an offline demo outside public/. Leave generated HTML out of Git.
- From the actual M14.1 main folder with local server stopped, run node .\AfterHours-M15.cjs prepare. This backs up touched files to the sibling folder ending in -before-campus-m15, checks, then commits locally. Push only after M15 READY. Manually deploy that commit on the existing protected Render service. Before commit, rollback with node .\AfterHours-M15.cjs rollback only if release files remain unedited and unstaged. After commit, revert the specific commit on a clean main branch, check, push and deploy the revert. For immediate hosted recovery use the previous working protected deployment.
- Review on iPhone and desktop. Confirm normal account on exit. Keep registration closed. Separate work remains for independent review, real multi-user acceptance, privacy/retention and rollout approval.

## 28 December 2026 · M16 · Faster tabs and private Android pilot

Android first, iPhone web access retained, ₹0 pilot. Continue M15. If installing from M14.1 the same package includes M15. Owner review and on-device acceptance are pending. Leave Supabase, Render settings, SQL, registration, admin scope, storage, the web manifest and sign-in policy unchanged.

- After a deliberate tap from an authenticated private screen, the destination GET can start alongside route checks. Only its matching route can consume that response once. The API still validates the session. Pending reads expire after four seconds, cancel on tab change, history, offline, visibility loss and sign-out, and never populate permanent storage. No speculative writes, detail requests or idle preloads.
- Run the independent Rendezvous state and programme list reads together after authentication. Prioritize the first portrait and defer lower frames until near the viewport. Decode feed imagery asynchronously and give immediate tap feedback when motion is allowed.
- Android owner app uses a single HTTPS origin in a WebView. It adds a private gate prompt, system Back handling, system image picker, inset handling, protected window and manual recovery via a fresh launch GET. The AfterHoursPilot/1 user agent marker changes presentation and worker registration only. It grants no permissions. No JavaScript bridge or credentials shipped. See android-pilot/README.md.
- Changed src/app/api/rendezvous/route.ts, src/app/{dating,wall,events}/client.ts, src/app/dating/discovery.tsx, src/app/events/scene.tsx, src/app/wall/components.tsx, src/app/theme.css, src/components/{app-shell,install,private-view}.tsx or .ts as applicable, src/lib/private-request.ts, DEVELOPMENT.md and TEST-REPORT.md. Added tests/tabs.test.mjs and android-pilot/ with Gradle config, helper, native source, resources, policy checks and guide.
- Local preparation verifies input versions, backs up changed existing files beside the project, runs web checks and the owner gate self-test, stages only known paths and creates one local commit. Review and push, then use the existing manual Render deploy. For an installed but uncommitted patch with no edits or staged release files use node .\AfterHours-M16.cjs rollback. For a committed change, revert the specific M16 commit in Git and redeploy the previous verified version. Keep the existing secure start command.

## 28 December 2026 · M16.1 · Welcome, college sign-in and Wall A

- Continue from the M16 private pilot. The signed-out configured home uses the supplied Inter welcome. Closed configuration retains the preview and health check. The signed-in directory and installed launch use the existing paths. Re-enter the server account check on verification and preserve validated links.
- Keep the staging owner gate, adult and current student checkbox, existing sign-in transport, eligibility checks and server validators. The owner confirmed eight digits, ten-minute expiry and the existing 60-second resend cooldown. A single numeric input supports paste and one-time-code autofill. No automatic replay on error. Use the manual button for an interrupted verification. If the provider length becomes unknown, set emailDigits to undefined to use manual entry. The underlined legal names are inactive until approved documents exist. Resolve this before public release.
- Use the supplied photos, logos and local fonts under public/ah-v1. Only the configured signed-out welcome preloads the walk photo. The two sign-in steps share one banner and follow the visual viewport. No simulated system controls.
- The Wall keeps its existing guarded client, ranking, moderation and 25-row local batches. Search works on the authorised feed in memory. Filter by content or Saved. Saved holds IDs in this tab's memory, without server persistence. A fresh read determines which posts remain accessible. Each feed remembers its own position, anchor, filter and batch. Clear on identity changes, sign-out or loss of access. The practice campus is separate.
- Rebuild local disconnected reviews with node review/build-wall.cjs and node review/build-campus.cjs before browser checks. No migrations, service changes, Android changes, registration changes or package additions. Render deployment remains manual.
