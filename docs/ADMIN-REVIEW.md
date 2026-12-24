# AfterHours · Admin dashboard

Only the confirmed pilot owner has admin and moderation access. Staging has the two migrations recorded below. The installer updates local source only. It includes no credentials, email addresses or real account identifiers. It works on either M10 or the earlier admin patch. The previous setup instructions for staff roles are superseded.

## Review without any setup

Open AfterHours-Admin.html in a browser. The fictional test runs from one file. All changes are held in that tab and reset on reload. No email, account or database connection is required. Use only the fictional entries.

1. Select Dating approvals and open the first profile. Open photos 1, 2 and 3 at full size. Close the viewer. Confirm approval to see the count decrease. On a different submission, try Request changes and give a short reason.
2. Open Reports & appeals, choose Unwanted contact, assign it to yourself and select Review item. Only the reported message appears. Dismiss the report with a reason and check Resolved.
3. Open Accounts and search for Aarav. Suspend the fictional account, then restore access. Try searching for Dev to see a restricted account.
4. Open Societies, create a society, choose Add representative and search for Ira. Confirm the representative, enable publishing, pause it and remove the representative.
5. Open My activity to see recent actions. Reset restores the original data. The test data is illustrative and does not simulate every permission rule or send notifications.

## Install locally on Windows

Stop the running server with Ctrl+C. Put only AfterHours-Owner.cjs beside package.json in the original AfterHours folder. Do not extract the source archive into that folder. Use PowerShell from the project root and proceed only if each step succeeds.

```powershell
node .\AfterHours-Owner.cjs
npm run dev
```

Sign in with the verified pilot account at the exact local address already configured for the project. Go to Profile → Notifications → Admin dashboard, or open /admin on that same site. The owner can also use /admin?practice=1 during development. The practice queue is fictional. A regular account cannot enter either dashboard or the moderation preview through the app. The standalone HTML is an offline demo with no access to the live site.

For a production build, stop dev with Ctrl+C. Run npm run build and wait for success before npm run start. Production ignores practice=1. To return to the fictional demo, stop production and run npm run dev. Keep registration closed and keep staging on the configured loopback address. The installer does not publish the app or connect to Supabase.

## Database and access

The existing after-hours-staging database recorded 20261224114340_admin_dashboard.sql and 20261224114700_sole_owner.sql on 24 December 2026. Do not apply these files again. If the earlier local admin patch was installed, this installer backs up its original migration and aligns the filename with hosted history. The SQL for that migration is unchanged.

The owner binding is separate from two time-limited grants. The current grants end with the pilot on 30 December 2026 at 12:52:38 PM IST. Eligibility and a completed campus profile are also required. Pausing access or expiring either grant denies the dashboard and report queue. Extending pilot eligibility alone does not renew staff privileges. Only a trusted database operator can revoke or renew the grants after checking identity again. There is no in-app option to promote another student. Removing the owner binding cascades to both grants and outstanding review tickets. No role is assigned automatically when a new user registers.

The sole owner cannot approve their own dating submission. It stays hidden while awaiting independent review. The fictional dashboard can be used to test the review flow without changing a real submission.

## Review and privacy rules

- The dashboard distinguishes registrations, email verification, currently eligible accounts, stored dating profiles, retained events and top-level Wall posts. The seven-day participation line counts distinct students who authored retained Wall posts or replies, Scene events or comments during the current IST day and the preceding six days. Counts below five are hidden. It excludes passive readers and does not track sessions.
- The dating queue contains pending submissions from other eligible accounts. An exclusive ticket expires after ten minutes. Back releases the review. Switching tabs clears the display and returning rechecks access. No raw storage URL, private email, matching filters or private message history appears. A reviewer must verify identity, suitability and three different photos of the applicant. Opening every photo enables the confirmation, and the database checks retrieval of all three objects, the reviewer, the current revision and the active request. Software cannot establish identity from a photo.
- Request changes keeps the card hidden and sends the explanation through Notifications. Opening or approving a profile is logged. Pausing or modifying the submission clears any review ticket. The internal audit trail is separate from the limited My activity view.
- Search by display name returns limited campus identity, a short staff reference, verification, restrictions and society roles. The account list excludes the operator. No dating status appears there. Seven-day suspensions and indefinite bans restrict community features. Sign-in and appeals remain available. Restoration does not override blocks or approval requirements.
- The existing M9 queue handles reports, appeals and deletion requests. Assignment and evidence review are required. A reply to a deletion request does not erase an account or its storage. Actual deletion remains a separate verified procedure. Moderators have no general conversation browser.
- Verify society identity and representatives outside the app before confirming. New societies start with publishing disabled. Pausing stops society event management without deleting existing events. Society representatives cannot grant themselves site administration.

## Rollback

Stop the server. Run node .\AfterHours-Owner.cjs rollback from the same directory. Run npm run dev to resume the previous local version. Backups are retained in the sibling AfterHours-before-owner directory. Local rollback does not revoke staff, remove the hosted migration or reverse moderation decisions. If the migration has been applied, revoke staff access separately and preserve the audit trail. Check deployment history before any future schema reversal.
