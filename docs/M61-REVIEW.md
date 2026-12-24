# AfterHours • Milestone 6.1

This is an update for the installed M6 project. Milestone 7 has not started. Keep the private pilot closed.

## Install on Windows

1. Stop the existing Next.js server with Ctrl+C in its terminal. Place AfterHours-M61.cjs beside package.json in the original AfterHours folder.
2. Run `node .\AfterHours-M61.cjs` from that folder. It checks the expected M6 files, refuses unrecognised changes, backs up changed paths in a sibling folder ending in -before-rendezvous-m61 and verifies the written bytes. Keep that backup. The source ZIP is for inspection only.
3. After installation succeeds run `npm run dev`. Use the exact configured local address for the existing pilot. Sign in with the existing approved account if needed. No SQL, new credentials, dependency installation, LAN access or registration changes are required for this staging project.
4. Open Rendezvous. Tap **Try fictional profiles** on the setup or awaiting-review page, or under **Profile and preferences** if already active. The direct path is `/dating?practice=1`. Look for **Fictional test** before interacting. Without that label, you are outside the simulation.

## Try the interactions

- There are 13 discovery cards and one existing fictional match, Arjun. Mira reciprocates a star or reply. Try the bubble on a photo or a prompt, then open Message and wait a few seconds. Messages are scripted. Tara demonstrates a one-sided like. Every other card reciprocates, starting with Mira.
- Tap the people icon for Matches or the chat icon for Messages. From a conversation, open the three-dot menu to unmatch or block. From a card, open the menu to block or simulate a report. No report is sent.
- Use X to pass. Like ten cards or use **Try limit** to start a fresh test with zero remaining. At zero, replies and stars are disabled. Pass still works. **Reset** starts at Mira with ten likes. The simulation is in memory, so reloading or leaving also discards progress.
- The test editor is fictional. Try changing the four visibility options or a caption, save and reopen to inspect the saved settings. Use sample media only. The simulated deck is fixed. It does not run the real matching filters, moderation or upload processing. Editing the fictional user does not change the people in the deck.
- **Exit test** returns to the real account. Real discovery still requires consent, three different photos of yourself, two prompts, reviewer approval and another eligible participant. The test has no impact on a pending review.

## Data and release notes

Normal login, eligibility and campus onboarding checks still run before test entry. Only the development route can select the in-memory client. Test actions never call the live Rendezvous API. The optional standalone HTML is a separate offline demonstration using the same view and fictional client.

M6.1 retains the two required answers. Local Lora Semibold is used for answers. DM Sans and the original brand remain. White cards use 14 px gaps, 16 px corners and one set of horizontal margins. Height is entered in centimetres and displayed in feet and inches. Academic year is entered explicitly. It is separate from the graduation-year filter.

The existing staging project already received 20261223165246_rendezvous_visibility. It changes field selection inside the server-only function and adds a private helper. It adds no columns or rows. Never push the old local migration directory to this staging project. For a separate database apply the reviewed M6.1 migration after M6 before running the updated app. Older profiles keep their previously shared branch and their discovery age choice. Previously private fields are not automatically shared. Public graduation year is omitted. Future saves include independent choices for age, height, branch and academic year. These apply to both discovery and the matched profile. Hiding age does not change mandatory age checks or private matching criteria.

Editing the real card can pause discovery and require review again. M6 review and moderation rules continue to apply. For a local rollback stop the server and run `node .\AfterHours-M61.cjs rollback`. This restores local source only. Leave the privacy migration in place. M6 assumes graduation year is public and may not render new cards. It cannot overwrite a profile saved with new privacy choices. Use M6.1 for further testing.
