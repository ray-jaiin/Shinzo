# Rendezvous • private pilot review

This replaces the two-photo setup and review procedure in M5. The current staging database already has the conversations migration. Do not run SQL, enable signups, add secrets or change the tester list to install this build. Older local migration filenames include timestamp differences from the hosted history. Do not push that directory to staging.

## Windows

Stop the running development server with Ctrl+C. Put the single installer in the original AfterHours folder beside package.json. Run from that folder.

```powershell
node .\AfterHours-M6.cjs
```

Check the success message before running `npm run dev`. Keep the sibling backup. The script checks the M5 source, skips identical files and refuses unexpected local edits. If your project contains a leftover files directory from the two older installers with only recognised patch payloads, it is moved intact into the backup to prevent duplicate TypeScript compilation. No network calls, dependencies, login settings or environment edits. The readable source archive is for inspection only. Do not copy it over your application.

To restore the previous local source, stop the server and run `node .\AfterHours-M6.cjs rollback`. If you enabled Rendezvous, pause first. A rollback leaves hosted data and permissions in place. Use M6 for all dating edits and review requests. M5 cannot submit the new consent or show the third photo and replies.

## Try the flow

1. Open the standalone fictional preview locally. Tap a speech bubble on any photo or answer and send a short reply. Mira reciprocates in this demonstration. Open Message, check the original item, send text and return to Messages. Try Arjun in Matches and the conversation menu. Reset preview starts over. Photos two and three are campus and dog placeholders. The fixtures simulate interactions in memory. No uploads leave the file, no reports are submitted, and only the live pilot enforces eligibility, moderation and filtering.
2. In the installed pilot, sign in as usual at the configured laptop origin. Open Rendezvous, choose Edit profile and preferences, answer two different prompts and save. Verify the saved details after reload. The name, age and interests option is off by default. Upload three distinct personal photos and check all three after refresh. Existing file types and 2 MB per photo still apply. Exactly matching re-encoded uploads are rejected for new slots. Distinctness and identity still require human review.
3. Check the visibility disclosure. Only request review if you want to consent. No automatic approval. The current single allowed tester cannot match another live member. Never put demonstration data into staging. The ownership and privacy checks are independent of the preview.
4. Use Pause to cancel a pending request or suspend discovery and chats. Resume requires consent. A change to saved details or any photo pauses the profile and resets review. The existing campus profile is independent. Test logout in another tab, then Back. A real two-account check must wait for an authorised second tester and a separate access change.

## Current approval procedure

The campus verification, adult eligibility and private storage requirements remain. A separate authorised reviewer must inspect the current three files privately, confirm identity, suitability and distinctness, and review both answers for inappropriate or identifying content. Never open public URLs. No self-approval. Review only requests with active consent. This read is for the authorised operator in the private SQL editor only.

```sql
select ref, revision, photos, details->>'prompt', details->>'answer',
       details->>'prompt2', details->>'answer2'
from after_hours_private.rv_profiles
where active and not approved and array_position(photos,null) is null;
```

After review, use the exact reference, revision and private paths reviewed. No matching row means stop and recheck. This also checks that all three objects still exist.

```sql
update after_hours_private.rv_profiles d set approved=true
from auth.users u join public.ah_profiles p on p.user_id=u.id
where d.uid=u.id and d.ref='REVIEWED-UUID'::uuid and d.revision='REVIEWED-REVISION'::uuid
  and d.photos=array['FIRST-PATH','SECOND-PATH','THIRD-PATH']::text[]
  and d.active and not d.approved and p.complete and u.email_confirmed_at is not null
  and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  and after_hours_private.approved(u.email)
  and 3=(select count(*) from storage.objects o where o.bucket_id='ah-rendezvous' and o.name=any(d.photos))
returning d.ref;
```

For reports use only the existing reason queue described in the M5 review file. The old two-path approval statement is obsolete. No routine chat access or moderator dashboard. Before expanding beyond the private pilot, decide evidence retention, deletion deadlines, handling of private orphan uploads, account-wide blocks, moderation ownership and tested multi-account access.

## Behaviour

- Discovery shows three reviewed photos, two prompts and answers, programme, graduation year and a random reference. First name, age and interests are optional before matching. Explicit consent is bound to a profile revision. Dating name, interests, age, bio, songs and intent are available after matching. Filters, gender preferences, account identifiers, storage paths and email stay private.
- A reply is an optional introduction attached to a like. It uses one of ten daily likes, resets follow IST, and it is invisible until mutual. A stale card cannot send a like. Later edits replace references to old media or prompts with an item-changed label. Pausing retains the pair but suspends access for both until both are active and approved.
- Chat is text only. Polling checks the current thread every four seconds while visible and inbox every ten seconds outside chat. Revocation takes effect on the next authorised request. A loaded screen can remain visible until the next check. Clear chat for me hides prior messages only for that participant. Unmatch, block and report end access for both. The pilot retains closed records pending a retention policy. There is no push delivery.
- Test without staging credentials using `node review/build.cjs`, `node review/build-discovery.cjs`, `npm run check` and `npm run test:browser` with Playwright Chromium installed. The discovery build generates AfterHours-Discovery.html locally. The attached preview is the same build under a new filename.
