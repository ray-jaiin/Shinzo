# AfterHours · Milestone 10 · Private release candidate

This update continues M9. It preserves the private pilot, registration gate, current OTP setup, matching rules and moderation permissions. There are no migrations or new dependencies. Nothing is deployed by the installer.

## Install on the laptop

1. Stop the existing Next server with Ctrl+C in its terminal. Leave the original project, backups and .env.local in place.
2. Put AfterHours-M10.cjs beside package.json in the original M9 project. The source ZIP is for inspection only. Do not unpack it over your project.
3. From that directory in PowerShell, run each command after the preceding command succeeds.

```powershell
node .\AfterHours-M10.cjs
npm run build
npm run start
```

The installer checks the files it replaces, preserves line endings in its backup and stops on unexpected edits. Keep the sibling folder AfterHours-before-release-m10. If a conflict is reported, retain the message and the local changes. Avoid force-copying the patch.

Use the exact local address already configured for the pilot, normally [localhost](http://localhost:3000). The production server must remain running to use private pages. The signed-in launch shortcut verifies the session and sends completed profiles to Wall. Invalid sessions return to sign-in. Anyone without an approved account stays outside the pilot.

## Review this build

- Open Home and tap Check again. Confirm a refreshed server time and readable text. Open Add to home screen. If installation is available, use the browser option and open the new icon. Confirm a separate window and recheck sign-in.
- With the production site already loaded once, stop the server. Reload a tab. Expect “Can’t reach AfterHours” with no feed, photos or messages. Restart with npm run start, then choose Try again. An already open screen may still show its current contents until navigation. The worker never queues writes.
- Copy a Wall post link or a Scene event link from an approved test account. Open it signed out, then verify the approved address and select Continue. Expect the original item when permitted. Deleted, restricted or blocked items must remain unavailable. Other query strings are discarded.
- Check Profile and refresh it. A stalled profile request should show a retry after 15 seconds. For a timed-out save, reload before repeating it. Uploads and removals have a 30 second client deadline. Use disposable test photos only. Removing the campus photo now switches off its sharing preference before removing the file. If deletion fails, retry it.
- Open Wall in a second tab. Sign out from Profile, then try Back and reload. Verify private content is hidden and a subsequent account cannot see earlier account drafts or conversations.

## Private phone testing

The private app is still restricted to its configured loopback origin. The laptop’s plain HTTP Wi-Fi address is unsuitable for installing the PWA on another device. Do not bypass the host checks or publish a tunnel. For a controlled Android test with the laptop configured for localhost, follow [Chrome USB port forwarding](https://developer.chrome.com/docs/devtools/remote-debugging/local-server). Forward device port 3000 to localhost:3000, use http://localhost:3000 on the device, then disable forwarding and USB debugging after testing. Use only your trusted laptop and your own device. Physical installation, Safari, push notifications and HTTPS hosting are outside this verification. See [installation requirements](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

## What remains before admitting students

- Keep registration closed. Verify the actual OTP, session expiry, sign-out, re-entry, account switching and camera uploads on real devices. Do not use real student data for fixtures.
- The hosted pilot currently has only one approved tester and no active moderator. Additional test identities and independent moderation coverage require separate approval. Do not manually open registration or change database grants to run these tests.
- With approved test accounts, repeat Scene Yes → No → withdraw, two-way matching, third-person denial, blocking, unmatching and review of a reported item. Confirm no dating details surface on Wall or Scene. Verify appeal routing and reviewer expiry.
- Before any hosted pilot, review the production origin, secure cookie configuration, backups and restore drill, storage limits, retention, deletion, reporting coverage and security advisor items. The current origin configuration intentionally accepts local development addresses only. A deployed build alone cannot enable hosted sign-in.

## Operator metrics

docs/M10-METRICS.sql is an optional read-only operator query. It returns 14 aggregate indicators from existing records. No analytics SDK, new permissions or tracking events were added. Counts for groups with fewer than five distinct contributors are blank, even at zero. Small groups can still be identifiable. Keep results private and do not publish repeated snapshots of small groups.

The seven-day window includes today and the six preceding calendar days in India. Campus contributors are distinct authors of retained Wall items, Scene plans or Scene comments. These measures exclude passive readers, simple visits, dating activity and untimestamped votes or RSVPs. Repeat contributors wrote on more than one day. Completed profiles are separate from verified registrations. Likes, messages and matches count retained records. This report cannot determine total unique visitors, daily logins or true retention. A future decision on analytics consent and retention is needed before collecting additional data.

## Reproduce and undo

Run npm run check and then npm run test:browser in a separate closed test copy with Node 24, Chromium and no pilot credentials. The browser suite expects port 3198 to be free. Generate missing fictional review pages using the build commands listed in docs/M9-REVIEW.md. Real device checks are separate.

To roll back, stop the server. In the same folder run these commands in sequence.

```powershell
node .\AfterHours-M10.cjs rollback
npm run dev
```

Close installed windows. If the fallback remains registered, open Chrome DevTools → Application → Service Workers for the local origin and unregister /ah-worker.js. Remove the installed shortcut if desired. Rollback restores source files and retains the backup. It does not undo user actions, change authentication or rewrite hosted records.
