# Rendezvous | Private pilot

The app keeps the existing single tester allowlist, current-student and adult approval, OTP and localhost restrictions. Do not add accounts or enable signups for this check. Staging already contains the matching database function and private bucket. Do not replay migrations, run a database push, change keys or copy the offline demo into public.

## Windows check

Stop the dev server before installation. From the existing project root, with the zip in Downloads, use PowerShell.

```powershell
Expand-Archive -LiteralPath "$HOME\Downloads\AfterHours-M5.zip" -DestinationPath ..\AfterHours-M5-Patch
node ..\AfterHours-M5-Patch\update.cjs
```

After the installer reports success, run these commands.

```powershell
node review/build-discovery.cjs
Start-Process .\AfterHours-Discovery.html
npm run dev
```

1. In the offline walkthrough switch photos, Like, Pass, block, report, pause and try the daily limit. The sample portraits use two crops per person. The form illustrates preferences without applying filters. No messages, moderation reports, student records or API calls are created.
2. On your configured laptop origin, sign in with the existing approved account. Check Wall after Continue and confirm Profile survives an edit and reload. Open Rendezvous. A campus profile alone must never create a dating card.
3. Select Maybe later and return. If you want to test persistence, use the separate opt-in form, save, reload and verify the private fields. Use only your own photos if testing uploads. Each upload saves immediately. These are real private uploads and are independent of your campus photo.
4. Check the visibility disclosure before requesting review. A request is not an approval. Until a reviewer approves both photos, others cannot see the card. Pause cancels a pending request. A replacement pauses discovery and resets photo approval. No second eligible student exists in the current pilot, so no real candidate is expected.
5. Test logout in another tab, then Back. Verify the private view is gone. Never share OTPs, photo paths, real names, session cookies or .env files in test reports.

## Reviewer procedure for the existing pilot

Only the authorised project operator should perform manual review in the private project. The app intentionally has no self-approval endpoint. Do not use these commands to approve unreviewed photos or your own request. A separate authorised reviewer must inspect the two current files in private Storage, confirm they are distinct, appropriate and belong to the approved adult tester, and verify consent and eligibility. Do not create public links. The following query only lists pending references and object paths in the SQL editor.

```sql
select ref, photos from after_hours_private.rv_profiles
where active and not approved and array_position(photos,null) is null;
```

Only after approval, substitute the exact reviewed reference and object paths in this guarded statement. Zero affected rows means stop and recheck. Do not remove the path comparisons.

```sql
update after_hours_private.rv_profiles d
set approved = true
from auth.users u join public.ah_profiles p on p.user_id=u.id
where d.uid=u.id and d.ref='REVIEWED-UUID'::uuid
and d.photos=array['FIRST-REVIEWED-PATH','SECOND-REVIEWED-PATH']::text[]
and d.photos[1]<>d.photos[2] and d.active and not d.approved
and p.complete and u.email_confirmed_at is not null and u.deleted_at is null
and (u.banned_until is null or u.banned_until<=now())
and after_hours_private.approved(u.email)
returning d.ref;
```

If a review fails, keep the profile unapproved. Review reports using only report rows. The display name, other preferences, likes and chats are unnecessary for this queue.

```sql
select p.ref, a.reason, a.created_at from after_hours_private.rv_actions a
join after_hours_private.rv_profiles p on p.uid=a.target
where a.kind='report' order by a.created_at;
```

This is a manual pilot queue. No automatic reviewer notifications or case management yet. Do not expand the pilot before a moderation owner, report response process, retention and deletion rules, account-wide blocks and unattended file cleanup are ready. A failed storage transaction can leave an orphaned private object. Reconcile references before removing any file. No campus photo is copied.

## Verification and rollback

In a separate closed configuration without staging environment variables, run npm run check. Build both offline previews with node review/build.cjs and node review/build-discovery.cjs, then run npx playwright install chromium and npm run test:browser. Tests are designed for 320, 390, 430, 768 and 1440 px.

Stop the server before restoring the original application files.

```powershell
node ..\AfterHours-M5-Patch\update.cjs rollback
```

Rollback affects local source only. Pause discovery before rollback if you activated it. Saved dating data, private photos, reports and actions remain in staging. The separately generated HTML stays offline and can be removed independently.
