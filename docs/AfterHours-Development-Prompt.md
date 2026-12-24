# AfterHours | Continue the existing app

Act as my senior product designer and full-stack developer. Continue building AfterHours in our existing project. I’m the founder and I test on Windows. Give me practical changes I can run and inspect. Keep this brief as the design direction for the remaining milestones.

## 1. Start from the work we already have

Read our latest project files, conversation, founder-approved decisions, 14-part blueprint and development log where available. Inspect package.json, current routes, layouts, styles, logo assets, auth guards, profile flow, Supabase policies and tests. Use the latest working version as the base. If you lack the source, ask once for the latest project ZIP or repository access. Exclude secrets, .env files, dependencies, builds and real student data. Do not pretend to have inspected missing files.

The last documented state is a combined 2.1, 3 and 4 revision with closed previews, email-code login, manual eligibility checks, onboarding, profile drafts and private photos. Verify what exists today. Local checks, hosted verification and founder approval are separate. Preserve every working piece even if a later milestone is pending. Keep the established Next.js App Router, TypeScript, React, Tailwind, Lucide, Supabase and npm setup unless the actual project differs. Preserve working links, redirects, session handling, sign-out, form validation, diagnostic routes, FAQ, favicon and browser history. Keep registration closed by default.

My new instructions supersede older visual and navigation choices. Keep existing privacy, membership, moderation and milestone rules. If a genuine conflict affects data exposure, explain it before implementing that specific change. Continue independent work. Save a reversible checkpoint, preserve my uncommitted edits and avoid unrelated rewrites.

## 2. What we are building

AfterHours is a private college social app for eligible NSUT students aged 18+. Students should be able to open it between classes, read a discussion, join a cricket plan or privately discover someone. Dating is optional. Campus participation must never reveal whether someone uses dating.

Use exactly four primary destinations in this left-to-right order. Show these exact labels consistently.

| Position | Label | Lucide icon | First thing the student sees |
| --- | --- | --- | --- |
| 1 | Rendezvous | Star, understated outline | One eligible profile, or a private opt-in screen |
| 2 | Scene | CalendarDays | Upcoming campus plans with Yes and No counts |
| 3 | Wall | House | Campus posts, replies and votes |
| 4 | Profile | UserRound | My profile, settings and privacy |

No fifth tab, global inbox, heart icon, centre create tab or generic dashboard. Use Wall as the default authenticated home after onboarding unless a valid protected deep link is pending. Keep Rendezvous first visually. Never open dating automatically on sign-in. Preserve tab filters and scroll position on return. Recheck permissions before restoring sensitive content. Clear account-specific state at logout.

On phones use a fixed, full-width white bottom bar, thin top divider, safe-area padding, approximately 56–64 px before the inset, 22–24 px icons and 11–12 px labels. Active icon and label use violet with a clear shape or weight change. Make the whole tab tappable. Ensure Rendezvous fits at 320 px. No floating navy capsule. Keep content and the final action row clear of the bar. On desktop keep a centred, readable feed around 620–680 px wide with the same navigation order, optionally in a compact left rail. Avoid stretching posts or scaling up a phone frame.

## 3. Visual direction and brand

Study the attached Fizz screenshots. Use the interface inside the phones as the reference. Ignore the colourful app-store backdrops, promotional headings, device frames and simulated status bars. Compare the college feed, topic feed, events, composer and conversation separately. Reproduce their density, hierarchy, alignment and ease of use with original AfterHours components. Omit Fizz features outside our scope, including global messaging and cross-campus feeds.

Keep our existing infinity “ah” symbol exactly as supplied, including its colours, shape and proportions. If the symbol and lettering share an SVG, preserve the symbol paths and change only the lettering. Keep the product name AfterHours in prose and metadata. Render the visible wordmark as **afterhours**, all lowercase, one continuous word, one colour, no gap or line break. Place it beside the symbol, never inside a badge.

I want the rounded, compact, bold feel of Reddit’s wordmark. Use the actual typeface only if available and licensed for our use. Otherwise start with locally hosted Nunito Sans ExtraBold or a similar rounded face at 18–20 px, weight 800 and tracking around −0.035em. Compare at actual phone size, especially the “rh” pair. Use a 26–30 px symbol with a 6–8 px gap and optically align the two. Keep the lettering visibly smaller than the icon. Use dark ink on white. Keep the original icon as the favicon. Use a single accessible brand name. Show me the final lockup at actual size and tell me the font used.

Use one shared light theme across login, onboarding, all four sections, forms, sheets and chat. Start with these adjustable tokens, then compare against the screenshots. These are proposed values, not sampled colours.

| Role | Starting value |
| --- | --- |
| Canvas and feed | #FFFFFF |
| Inputs and quiet surfaces | #F6F6F9 |
| Main text and headings | #17171C |
| Supporting text | #656570 |
| Hairline separators | #E8E8EE |
| Interactive violet | #7138D9 |
| Pressed violet | #5724B6 |
| Selected tint | #F1EBFF |
| Errors and destructive actions | #B42332 |

Keep the original multicolour logo as the exception. Use violet sparingly for selected filters, votes, primary actions and outgoing messages. Avoid a separate colour palette per tab. Use a clean system sans or existing Inter for body copy. Start with 15–16 px post text, 21–23 px line height, 13–14 px author names, 12–13 px metadata and 17–20 px screen headings. Use a 4 px spacing scale, 14–16 px feed gutters, 10–14 px vertical post padding, 30–34 px avatars and 10–14 px media corners. Keep feeds flat with thin dividers. Avoid heavy shadows, gradients behind content, repeated card containers, ornamental blobs, giant welcome text and unnecessary explanatory copy.

The signed-in screen should immediately show useful content. Move the current illustrated hero out of the authenticated experience. Preserve the artwork for a restrained signed-out or marketing use. Keep the sign-in action prominent, the closed-registration message honest and the verification flow intact. Keep diagnostics accessible without making them the main student experience.

## 4. Wall | The campus conversation

Build the closest visual match to the Fizz college feed here. Use a compact header with the brand on the left and the campus context shown once. Add only working header actions. Keep the campus fixed to NSUT. Do not show fake selectors, decorative notification dots or inactive search buttons.

Directly below, use a horizontal text filter row with a short violet underline. Start with Trending, New and Polls. Reuse existing sorting rules. If none exist, define the initial ranking in plain language and test deterministic ordering. Keep filter state when opening a thread and returning.

Each post follows this reading order.

1. Small avatar, display name, relative time and a discreet overflow menu. Follow the approved named-post policy. Never expose email, student ID, dating participation or private profile fields. Fizz’s anonymous appearance is a visual reference only. If anonymity is later approved, implement it as a separate privacy feature.
2. Natural text wrapping and optional image or poll. Keep the post body left aligned. Place a narrow vertical up-chevron, score and down-chevron rail on the right, aligned near the post body. Keep the rail clear of text and images.
3. A quiet action row with reply icon and count, plus approved actions such as eligible-only sharing. No direct message action. Open the thread on body tap. Votes, links, menus and poll taps must never open it accidentally.
4. Thin divider, then the next post. At 390 × 844 with ordinary text sizes, aim to show two complete short text posts and the beginning of another. Let media and larger accessibility fonts take the space they need.

Allow one vote per eligible account per post. Tapping the selected arrow removes the vote. Switching arrows replaces it. Reconcile totals with the server and recover gracefully after failure. Provide one-level replies and show the original post above them. Keep reply drafts when a request fails.

Place a 48–52 px violet circular plus above the bottom bar at the lower right. It opens a focused composer with Close, the posting identity, “What’s on your mind?”, supported image or poll controls, and Post. Keep Post disabled until valid. Show upload progress and errors. Confirm before discarding a populated draft. Provide report and block controls in context. Do not build extra topics or tabs just because they appear in the references.

## 5. Scene | A feed for making plans

Reuse the Wall header, gutters, avatars, dividers, composer pattern and floating plus. Scene should feel like the same app with a different question. Here the question is “Who’s in?” Replace the voting rail with event details and two clearly labelled response buttons. Avoid a ticketing homepage, giant posters or a calendar grid as the default.

Use Upcoming, Today and My plans. Sort upcoming events by their next start time, using Asia/Kolkata for campus dates. My plans should distinguish events I created and those I responded Yes to. Show pending approval separately where applicable.

A typical short event should read like this, with the counts inside tappable controls.

> Aarav · 12 min ago  
> **Cricket today at 6?**  
> Today · 6:00 PM · NSUT Sports Ground  
> Bring a bat if you have one.  
> **Yes · 12**  **No · 3**

This is an illustrative design fixture only. Show both aggregate counts, including zero, to eligible viewers before and after voting. Let each viewer choose Yes or No, switch with one tap or tap the selected choice again to withdraw. Mark their selection with a check and a tinted background. Keep the other choice neutral. Never treat No as a downvote. Do not show names or voter lists through these buttons. One account has at most one response per event. Prevent duplicate taps, persist after refresh, restore the previous state on failure and update other viewers from authoritative data.

The plus opens Create event. Put title, date, time and location first. Let “Today” and quick time choices make informal plans fast. Provide optional details and an optional image. Reject past start times, handle midnight correctly, and show a specific date when “Today” no longer applies. Allow authorised organisers to edit or cancel. Make cancelled and ended states obvious and close voting. Define an end-time rule if the existing blueprint lacks one.

Preserve personal and verified society events, invite visibility and organiser approval rules. Only verified accounts with the correct role can publish as a society. For restricted events Yes expresses interest or requests entry. Display “Pending approval” when necessary. The total counts responses, not approved attendance. Keep restricted details protected even through shared links. Never create a private chat from an RSVP.

## 6. Rendezvous | Private dating and matched messages

Use the same neutral white and violet system. The star should be understated enough that opening the app around classmates feels comfortable. Avoid hearts, romantic illustrations, pink themes and splash screens. Keep eligibility and explicit dating opt-in separate from ordinary profile setup.

For eligible opted-in students the first screen is discovery. Show one profile immediately. Use the top right for two compact controls with accessible labels.

- **Matches** opens mutual matches, newest first. Show a subtle indicator for a new match. A match exists only when both people have liked each other. Keep incoming one-sided likes hidden under the current approved policy. Never reveal them through thumbnails, counts, API responses or notification copy. If I explicitly approve a future Likes received feature, keep it separate from mutual matches.
- **Messages** opens conversations with active matches only. Show the match’s permitted photo and name, last message, time and unread state. New matches without a conversation can start one from Matches. Both routes open the same conversation for a pair.

Keep these controls inside Rendezvous. No global inbox, ordinary DMs, chat requests, messaging from Wall authors, event organisers or public profiles. Keep dating activity out of other tabs and their badges.

Use one large, well-cropped portrait followed by first name, age, permitted campus context, interests and a short prompt answer. Keep the person and first meaningful detail visible without scrolling on a typical phone. Use a quiet X for Pass and a star for Like, with accessible labels and clear tapped feedback. A swipe may be an enhancement. Always retain buttons. Prevent double submissions. Use only explicitly shared dating data. An owner-only profile photo must never become public automatically.

Respect the existing 10-like limit per IST day and enforce it in the database. Exclude self, blocked, ineligible, paused and otherwise excluded profiles. Handle an empty discovery pool, exhausted likes, offline errors and a paused profile with honest messages. Before implementing dating persistence, settle any unresolved rules for resurfacing passed profiles, resetting likes and retaining matches while paused.

When a mutual match forms, create it once even when both likes arrive together. Show a restrained “You matched” sheet with Message and Keep exploring. Keep the conversation text-only initially. Incoming messages use a soft neutral bubble and outgoing ones use violet. Provide a keyboard-safe composer, send progress, retry without duplicates, timestamps and an accessible menu for unmatch, block and report. Preserve the conversation’s scroll position when reading older messages.

Enforce membership and active-match status on every chat read, send and live subscription. Reject third parties and stale sessions even through direct links. On unmatch, block or eligibility loss, revoke access, stop live updates and clear sensitive cached views. Respect approved evidence-retention rules. Never give admins routine access to private chats.

## 7. Profile and shared quality standards

Keep the existing onboarding, saved drafts, editing, private media and visibility controls. Profile is the fourth destination. Group My profile, Privacy, Dating preferences, Blocked accounts, Help and Sign out logically. Render only available functions. Explain who can see each editable field. Keep dating visibility off until explicitly enabled. Make it easy to pause discovery without leaving the campus community.

Create shared tokens and components for the app shell, brand lockup, tab bar, section header, filter strip, author row, feed item, media, action buttons, overflow menu, composer, bottom sheet, feedback and empty states. Reuse the feed structure across Wall and Scene while keeping event responses separate from post voting. Prefer the existing icon and component libraries. Build components as needed. Avoid a new dependency for a minor effect.

Support touch, keyboard, screen readers, visible focus, reduced motion, text enlargement, sufficient contrast and approximately 44 px tap targets. Respect device safe areas and software keyboards. Keep dialogs accessible, restore focus after dismissal and make Back predictable. Give each screen deliberate loading, empty, failure, retry and permission-denied states. Avoid flashes of private content during session checks.

Use existing server-side checks and database policies. Keep the confirmed @nsut.ac.in restriction, manual adult and current-student approval, expiry checks and private storage. A valid mailbox alone is insufficient. Keep credentials server-side and out of examples. Add reporting and blocking alongside interactions, with moderator access ready before any student pilot. Never expose real student data in screenshots or development fixtures.

## 8. How to deliver this work

**First cycle — redesign the shared interface now.** Briefly inventory the actual project and explain the files you will touch. Then implement the visual revision within the current review cycle. Start with the shared theme, wordmark, responsive four-tab shell, login, existing onboarding and Profile. Give me a way to inspect Wall, Scene, Rendezvous, Matches and Messages in context using isolated local previews with fictional fixtures, only if needed. Keep them clearly identified as previews, excluded from public builds and separate from live data. Preserve current closed routes. Never bypass authentication or seed the real database to demonstrate the UI. No new live social functionality or schema changes in this design pass.

**Subsequent cycles — continue the existing milestone sequence.** After my review, finish outstanding login and profile checks. Then implement 5 dating discovery, 6 mutual matches and chat, 7 events, 8 Wall, 9 notifications and moderation, and 10 release checks. Maintain the same design across all stages. Follow the existing founder approval checkpoints. Do not restart earlier stages or mark later ones complete based on previews.

For each cycle, run the available project checks, including npm run check and npm run test:browser where configured. Report what actually passed, failed or could not run. Test at 320, 390, 430, 768 and 1440 px. Inspect rendered screens for clipped labels, excessive whitespace, overlapping controls, misplaced badges and horizontal scrolling. Check login, reload, direct links, Back, logout and private-route protection. Keep working tests and update expectations for intentional UI changes. Verify hosted behaviour separately when a staging environment exists.

As functionality lands, test these user journeys with authorised test accounts.

- A student signs in, lands on Wall, changes filters, opens a thread and returns to the same position.
- A student posts a cricket plan. A second student votes Yes, switches to No and withdraws. Both accounts show correct totals after refresh.
- A likes B. B receives no identifying information about that like. Neither can chat. B likes A. Exactly one match exists and both can enter the same conversation. C cannot access it. Unmatching or blocking stops access.
- A student who never opts into dating can still use Wall and Scene. Another student cannot infer that choice.
- Signing out and switching accounts never reveals the previous student’s drafts, photos, matches or messages.

End each delivery with a short change summary, exact files changed, screenshots where available, Windows PowerShell commands from the project root, a short manual test checklist, rollback steps and any genuinely pending decisions. Update the existing development log and test report. If you can edit the project, make the changes and return the working update. If you can only provide code, give complete replacement files or precise patches with paths and installation steps. Never give me an unrelated standalone mockup as the final implementation.

Begin with the shared interface revision. The first design review should let me judge the smaller afterhours wordmark, four-tab navigation, Wall density, Scene voting and private dating controls side by side before we build the remaining backend features.
