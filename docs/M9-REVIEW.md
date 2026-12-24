# AfterHours · Milestone 9 · Notifications and moderation

## Install on M8

Stop the running development server with Ctrl+C. Save the M9 installer beside package.json in the existing project. Run the first command in PowerShell. Start the server only when the installer confirms success.

```powershell
node .\AfterHours-M9.cjs
npm run dev
```

The installer checks existing source before writing and backs up changed files in the sibling AfterHours-before-activity-m9 folder. Keep that folder. It applies local changes without installing new packages, reading secrets, contacting Supabase or changing the sign-in configuration. If a conflict appears, compare your local edits before proceeding. The source ZIP is for inspection and includes FILES.md. Its two log files contain just the additions.

To undo the local patch, stop the server, run `node .\AfterHours-M9.cjs rollback` and restart. Local rollback leaves the staging migration, social restrictions, blocks and audit history intact. M8 lacks the review and appeal screens. Do not operate a student pilot on the rolled-back UI.

## Review with fictional data

Use the standalone HTML or sign in at the configured local origin and open /activity?practice=1 in development. The **Fictional test** banner identifies the simulation. It combines the student and moderator views on purpose. Practice never appoints a live reviewer. Only the activity area is interactive in the offline HTML. Its detail previews show sample text in place of a live post or event.

1. Tap Unread, open Ira’s reply, return, then mark everything read.
2. Tap the shield. Check Campus overview and filter the open queue by Message. Choose the report, assign it to yourself and select Review item. Only one message is shown. Select an action, enter an explanation, confirm, then check Resolved.
3. Go back and open the help icon. Try an appeal and review its pending status. Reset clears the sample decisions and requests. Exit test returns to the normal app.

## Ordinary use

The bell on Wall and Scene and the Notifications link in Profile open /activity. Read status belongs to each account. Activity refreshes on entry, on return to the foreground and approximately every 45 seconds while visible. Posts and events use the existing protected links. The live feed starts empty. Alerts cover new Wall replies, Scene invitations, requests, joins, approval decisions, changes, cancellations and moderation outcomes. A withdrawn response or revoked invitation no longer grants access to a notification. Open event joins omit the guest’s name. Official events use the society name for host updates. Upvote alerts, push and email delivery are off.

Rendezvous keeps its own mutual match and message indicators. No one-sided likes appear in notifications. To report an incoming message in a live match, select the dots beside its timestamp. Only a participant can report a message still visible to them. Reporting a single message leaves contact unchanged. Use Block to stop contact. Existing Rendezvous profile reports continue to exclude the pair as a safety measure. A block in any section now prevents contact across all three sections, including existing matches. Unblocking remains an operator process. Examples in previous review notes about section-only blocking are superseded.

## Operator controls and limits

The existing staging database received 20261223213612_activity once. No migration command is needed on this project. A separate M8 instance requires that migration before installation. Auth, OTP eligibility, pilot expiry, closed registration and the single configured tester remain in force. There are no real moderator grants. Without one, real reports are stored but no in-app reviewer can process them.

Before admitting students, designate independent, trusted and currently eligible reviewers. A database operator provisions each time-limited membership using the verified internal profile identifier and expiry in after_hours_private.moderators. Keep the private schema inaccessible from clients. Check the existing single-tester gate before planning any multi-account pilot. Do not give students service credentials or rely on user-editable profile fields. A reviewer cannot handle their own reports or reports about themselves. Revocation or expiry prevents further review operations. A new reviewer can claim an expired assignment.

The live shield appears only for authorised moderators. Queue metadata contains the report reason, display names, category, time and assignment. Claim a case and inspect the reported item before deciding. A report references current content, not an immutable snapshot. Wall and Scene media have an access check before and after download. Profile review is limited to reported dating text. Dating photos still use private pilot review. The reviewer cannot browse chats. Each evidence read and decision is recorded in after_hours_private.actions_log. A resolved case rejects a second decision. Keep explanations generic and free of reporter identity, dating details and message contents.

A moderator can dismiss a report, hide eligible content, restrict social features for seven days or impose an indefinite social ban. These restrictions cover Wall, Scene and Rendezvous. Account access remains available so the person can read the decision and appeal. Restoring social access requires a reviewed appeal. Restoring removed content requires separate operator review. Deletion requests enter a manual verification queue. A response does not erase an account. No automated deletion, broad user directory, society role provisioning UI or external delivery channel was enabled. Society verification remains with the private operator as in M7. Confirm reviewers, appeals coverage, evidence retention, reporting response times and safe deletion handling before opening registration.

## Reproduce

Use Node 24 in a closed test environment. For all offline suites generate missing fixtures with node review/build.cjs, node review/build-discovery.cjs, node review/build-scene.cjs, node review/build-wall.cjs and node review/build-activity.cjs. Then run npm run check and npm run test:browser with Playwright Chromium available. See TEST-REPORT.md for the tests performed separately on the development server and hosted database.
