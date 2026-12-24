# AfterHours · Milestone 8 · Wall

## Install over Milestone 7

Stop the current development server with Ctrl+C. Save the single M8 installer next to package.json in the original AfterHours folder. Run the first command below, then start the server only after the installer reports success.

```powershell
node .\AfterHours-M8.cjs
npm run dev
```

The installer checks the M7 files, creates a sibling backup named AfterHours-before-wall-m8 and verifies its writes. If it reports a conflict, compare your local edits before continuing. It leaves environment files, dependencies, login and pilot settings alone. Keep the backup. FILES.md in the source ZIP lists the exact paths. The two log entries in that archive are additions only. There is no need to extract the ZIP.

To restore M7, stop the server and run `node .\AfterHours-M8.cjs rollback` from the same folder. Restart with `npm run dev`. This restores local source only. Existing hosted posts and files stay private in staging. Move the backup to a safe location before a future reinstall.

## Try it privately

1. Sign in to the existing pilot at its configured localhost origin. Open /wall?practice=1 in development or choose **Try fictional posts** at the bottom of the Wall. Check for **Test · Kiran** before posting. The offline HTML opens the same fictional feed without a login. Its navigation bar is for context and only the Wall is interactive.
2. Vote on Aarav’s post. Tap the other arrow to switch, then tap it again to undo. Answer Ira’s canteen poll. Try all three filters. Open a thread and go back to check your place.
3. Write a reply to the post, then reply to a comment. Sort by Top and New. Nested replies stay with their parent.
4. Create a poll with the violet plus. Choose **Use Aarav**, open New and vote. Return to Kiran to see the total or delete your post.
5. Open the three-dot menu on another student's post to try reporting or blocking. Reset or reload to erase test changes. Exit test returns to the live Wall. The simulation uses starting totals and simplified account rules. It never publishes a report or uploads a photo to staging.

## What students see

The normal /wall page is real. An empty state is expected until the first eligible student posts. The pilot still requires the configured origin, confirmed pilot email, a valid session, current adult and student eligibility, and a completed campus profile. No dating profile is required. The private test selector is excluded from the production build. Use the offline file for a phone review if the configured origin only permits localhost.

Posts and replies display the author’s campus name, programme and graduation year. The optional campus portrait requires both the account privacy switch and a choice on that particular item. The switch controls previously opted-in items too. A photo uploaded as post content is separate. Never post someone else’s image without permission. There are no author DMs or dating details here. A shared link provides no extra access.

Trending sorts by net votes plus visible replies, divided by 60 plus age in minutes. New and Polls show the latest first. Ties use newest creation time, then descending post ID. To avoid jumps while reading, Refresh or tapping the active filter recalculates order. Totals also refresh on changes, when the tab becomes visible and roughly every 30 seconds. The small pilot retrieves visible data together and renders 25 posts at a time. Server pagination and larger load testing are pending.

Pilot limits are 1,200 characters per post, 500 per reply and up to 12 new posts or replies combined in one minute. Add one still JPEG, PNG or WebP up to 2 MB and 16 megapixels, or a poll with two to four distinct answers up to 60 characters each. Images are converted to WebP and limited to 1440 pixels on each side. Authors cannot vote on their own items or answer their own polls. Direct votes and poll choices can be replaced or withdrawn. Other readers receive totals without voter names. Wall blocks hide content in both directions. Existing Scene and Rendezvous restrictions are respected. Wall actions leave Scene and Rendezvous records untouched.

## Operator review

The existing private staging project has migration 20261223210832_wall. Do not reapply it or push unrelated migrations. A separate database on M7 needs this migration before using the live feature. Only the server can execute the Wall RPC. The browser receives media via authenticated routes. Deletion hides the item and its replies. Moderators can still review retained records and files.

In the private operator SQL console, review the report queue without exporting it.

```sql
select r.id as report, r.created, r.kind, r.reason, i.id as item,
       i.body, i.deleted, i.removed, i.picture is not null as has_image
from after_hours_private.wall_reports r
join after_hours_private.wall_items i on i.id=r.item
order by r.created desc;
```

After reviewing a specific report, an authorised operator can set removed=true on the corresponding wall_items row. This hides the item and descendants while preserving evidence. There is no automated action from a report. A unified review interface, notification rules and cross-section block management remain for M9. Confirm a retention and orphan upload cleanup policy before widening the pilot. An interrupted storage write can leave a private file that has no post.

## Reproduce the checks

Use Node 24, installed project dependencies and Playwright Chromium. In a closed test environment run `node review/build-wall.cjs`, `npm run check` and `npm run test:browser`. For the older offline suites, generate missing previews first with `node review/build.cjs`, `node review/build-discovery.cjs` and `node review/build-scene.cjs`. See TEST-REPORT.md for the separate integration and staging checks.
