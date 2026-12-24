# AfterHours • Milestone 7 • Scene

## Install from M6.1

Stop the development server in its original PowerShell terminal with Ctrl+C. Put AfterHours-M7.cjs in your AfterHours folder beside package.json. Run `node .\AfterHours-M7.cjs`. After the success message, run `npm run dev`. Keep the sibling AfterHours-before-scene-m7 backup. The source ZIP is for inspection only. Do not unzip it over the project. No new dependencies or configuration changes are required.

The installer checks the M6.1 baseline and refuses unexpected edits before writing. It appends the development and test log entries. It does not read .env files, download anything, contact Supabase or touch authentication. To restore the previous local source, stop the server and run `node .\AfterHours-M7.cjs rollback`. Local rollback preserves the hosted tables, media, events and responses. The M6.1 app ignores them.

## Review without publishing

- Sign in to the existing private pilot at its configured localhost address. Finish the campus profile if necessary. Scene does not require Rendezvous. Tap **Try fictional events** at the bottom of Scene or visit **/events?practice=1** in development. Check that the strip says **Test · Kiran**. In the standalone AfterHours-Scene.html file only Scene is interactive.
- Tap Yes, No, then No again on the cricket plan. Check the selected response and both totals. Try Today and My plans. Fixture times move to tomorrow if 6 pm has passed in India.
- Open **Golden hour photo walk**. Tap Yes. The place is private until approved. Choose **Use Aarav**, open the walk, approve Kiran and return to Kiran. Check the place, comments and Going group.
- Try **+** to create a plan for tomorrow, then edit or cancel it. To test invitations, copy the other student's code under My plans, switch back, create an invite-only plan and enter the code in Manage plan. Switch accounts to view the invitation. Removing an invitation removes its response too.
- **Reset** clears the simulation. **Exit test** returns to the real feed. Reloading clears the test data. No real event is created in this mode, no reports are sent, and the counts include fictional starting totals. The simulation uses local images and simplified permissions. It is not a second live account or an alternative login.

## Live private pilot

The ordinary **/events** page reads and writes staging data. An empty feed is expected while there are no real events. The guard continues to require approved adult and student status, a valid session, a completed profile and the configured local origin. Public visitors see the existing closed preview. Registration stays restricted.

- Dates use IST. All events last two hours, including those spanning midnight. Upcoming includes events in progress. Today uses the start date. The last response remains visible after cancellation or expiry. My plans groups organising, pending, going, declined and historical plans. Organisers manage their own plans without voting on them. Capacity counts approved places and excludes the organiser.
- Yes is immediate on open or invited plans. For approval plans Yes requests a place and is counted independently of confirmed attendance. No is a response, not a rating. Choosing the same answer again withdraws it. Responses use one row per participant per event, event locks and explicit desired values. The feed refreshes on actions, on return to the foreground and approximately every 20 seconds while visible.
- Other students see totals only. Organisers see names to handle approval requests and invitations. A plan's audience and publishing identity are fixed after creation. Restricted titles, organisers, times, categories and counts are visible for approval plans. Keep sensitive details in the protected location, body, cover and discussion. Invite-only events are hidden completely from non-invitees. A shared link grants no permission. A Scene code lets someone invite you and never signs them in.
- Text comments use the student's display name. An RSVP never creates a chat. A Scene block hides each party's events and comments from the other. Existing Rendezvous blocks and reports are respected by Scene without disclosing their source. Scene blocks do not change dating data.
- The existing staging project received migration 20261223172107_scene once. Do not push the entire local migration history. A fresh separate M6.1 database needs this migration before deploying M7. Only the server may call ah_scene. Covers are checked, resized within 1440 × 1440, converted to metadata-free WebP and served through an authenticated route. Each image request rechecks permission before returning the bytes.
- The pilot has no verified society administrators yet. A trusted operator must independently verify the organisation and administrator before provisioning a verified scene_societies row and the corresponding scene_admins membership. Student clients cannot assign roles. Removing authorisation hides the publisher's official events. Society verification is not university endorsement.

## Moderator handoff and remaining scope

Use the restricted Supabase SQL console only. The report subject equals the event ID for an event report and the comment ID for a comment report. A reviewer can inspect the reported item with the following read-only query. Do not export the queue or sensitive details.

```sql
select r.id, r.created, r.reason, e.title, r.event, r.subject,
 case when r.subject=r.event then e.body else c.body end as reported_text
from after_hours_private.scene_reports r
join after_hours_private.scene_events e on e.id=r.event
left join after_hours_private.scene_comments c on c.id=r.subject and c.event=e.id
order by r.created desc;
```

After review a trusted operator can set removed=true on the specific verified event or comment record. This hides the item without deleting evidence. Review the existing pilot access controls before suspending accounts. No new automated moderation or administrator interface is enabled. Society registration, logo and directory management, moderation dashboards, lifecycle retention, orphaned upload cleanup after ambiguous transport failures and large-feed pagination remain outside this pilot. Confirm the two-hour rule and organiser permissions before expanding access.

To reproduce local checks, build the fictional fixtures using `node review/build.cjs`, `node review/build-discovery.cjs` and `node review/build-scene.cjs`. Run `npm run check` and `npm run test:browser` in a closed test environment with Playwright Chromium installed. Use only approved accounts for future live end-to-end tests.
