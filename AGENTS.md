# FASTapp: notes for coding agents

This is the single source of project instructions for coding agents (Codex, OpenCode, Claude Code and others).
`CLAUDE.md` is a symlink to this file, so edit only `AGENTS.md`.

FASTapp is a prototype of the Familiar Auditory Sensory Training (FAST) app described in the class project doc.
Families record personal stories, grouped into 4 story sets, that are later played to a patient with a disorder of consciousness.
It is a React 19 + Vite 7 web app built for phones, with a simple layout for computers, and it stores everything in Firebase (Cloud Firestore).

- **Live:** https://fast-app-cs499.web.app
- **Design canvas** (every screen, design decisions, and space for future designs): https://claude.ai/artifact/CquXcpcqKMESpw2XEK8N9W
- **UI guide** (annotated walkthrough of the screens): https://claude.ai/artifact/PTAsrDbXoU1zTCmvN1wXZq

The two claude.ai links may not open for every agent; everything they contain that matters for the code is written down in `docs/`.

## Start here

This file has the rules of the project and the facts you need for most changes.
For more depth, read the doc that fits the task:

| Doc | Read it when |
| --- | --- |
| [docs/requirements.md](docs/requirements.md) | You need to know what the app must do. It summarizes the class project doc (the PDF isn't in this repo), with what's built and what isn't. |
| [docs/architecture.md](docs/architecture.md) | You're changing code: navigation, data flow, storage, recording, playback, the editor, styling, pitfalls, how to change the data model, and how to test. |
| [docs/design.md](docs/design.md) | You're changing anything people see: the look, colors, layout, wording, and the reasons behind each design decision. |
| [docs/roadmap.md](docs/roadmap.md) | You're building something new: what's left, in order, with suggested approaches. |

### How to work on a task

1. Read the relevant docs above and the code you'll touch.
2. Run `npm install`, then `npm run dev:local` to work against a local emulator with sample stories.
3. Make the change in the style of the code around it.
4. Check it in the browser at phone width and at 1280 px, in light and dark mode (see [Testing](docs/architecture.md#testing)).
5. Run `npm run lint` and `npm run build` to be sure it's clean and builds.
6. Update the docs the change affects: this file, `docs/`, `README.md`, and the comment at the top of `firestore.rules` if the data model changed.
7. Stop any dev server you started.
Deploy only when asked, following the safety rules below.

## Working rules

These apply to every change.

### Writing style

- Never use em dashes, in code, comments, UI copy or docs.
Use plain dashes, commas or separate sentences instead.
- In long Markdown files, put each full sentence on its own line.
Keep normal Markdown structure (lists, headings, code blocks).
- Write code that reads like the code around it: match its comment density, naming and idioms.

### Git

- Never add an AI co-author or attribution to commits (no `Co-Authored-By: Claude ...` or similar lines).
Commits are authored by the repository owner only.
- Never edit `CHANGELOG.md` or any file marked as auto-generated.

### Engineering

- Prefer quality, simplicity, robustness and long-term maintainability over saving development time.
- Fix bugs by first reproducing them end to end, the way a user would hit them, so the fix addresses the real problem.
- When testing the UI, be picky: check phone width, a computer window (960 px and wider), and dark mode, and fix anything that clearly looks off.
- Kill any dev server or background process you started (for example `npm run dev`) before you finish.

### Data and Firebase safety

- The app has two Firebase projects: `fast-app-cs499` (live) and `fast-app-cs499-dev` (dev, for testing branches; alias `dev`).
They share nothing: each has its own database, accounts and site.
Never deploy rules, hosting or anything else to `fast-audio-playback-demo`, which is a separate audio recorder demo that this app grew out of.
- Every deploy names its project (`--project fast-app-cs499` or `--project dev`); never run a bare `firebase deploy`.
Try changes on the dev project (`npm run deploy:branch` or `npm run deploy:dev`) before the live one, and deploy to the live project only when asked.
Before a live deploy, confirm the target really is `fast-app-cs499`.
With the Firebase MCP server, change the project directory and the active project in two separate calls, then check `firebase_get_environment` again: setting both in one call once deployed this app's rules to the wrong project.
- Test with `npm run dev:local`, which uses a local Firestore emulator with sample stories and can't reach live data.
`npm run dev` and `npm run dev:mobile` use the live database, so deleting a story there deletes it for everyone.
The live project still runs the version from before sign-in (its rules, its data, and no sign-in providers), so this code only works there once it's moved over (see [docs/roadmap.md](docs/roadmap.md)); until then use `npm run dev:local` or `npm run dev:remote`.
When cleaning up test data on the live database, delete only stories titled `... (delete me)`.
Keep the owner's own test story "Hello Hi Test".

## The FAST rules

These come from the project doc ([docs/requirements.md](docs/requirements.md)) and were confirmed by the project owner, so don't change them without asking.

- There are exactly **4 story sets**: Happy set 1, Happy set 2, Challenging set 1 and Challenging set 2 (doc slides 10, 11 and 21).
- A story can be any length up to **5:00, counting the patient's name** said 3 times at its start.
- A set holds any number of stories that add up to **9:00 to 11:00**.
- A saved story can move to any set, including one with the other affect (a happy story can become a challenging one, and the reverse), as long as both sets stay at or under 11:00.
The client asked for this after testing (it was first built to keep the affect).
- Randomness belongs to playback: each session plays a random set not yet played that day, with the stories in a set in random order (slides 22 and 23).
The schedule around it (4 sessions a day, at least 2 hours apart, 168 in all) isn't enforced yet.
- Open question: the slide 10 scenario gives happy sets 9:45 to 10:15, while the user stories (slides 11 and 19) say 9:00 to 11:00.
The app uses 9:00 to 11:00 for all 4 sets until the client says otherwise.

The limits live in `src/stories.js` (`STORY_MAX`, `SET_MIN`, `SET_MAX`, `NAME_MAX`) and are mirrored in `firestore.rules`.
Change both together.

## Commands

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev:local    # http://localhost:5173, against local Firestore and Auth emulators with demo accounts and stories
npm run dev          # http://localhost:5173, against the live database
npm run dev:mobile   # HTTPS on the local network, for testing on a phone (live database)
npm run dev:remote   # http://localhost:5173, against the dev Firebase project
npm run build        # production build into dist/, for the live project
npm run deploy:dev   # build for the dev project and deploy it to https://fast-app-cs499-dev.web.app
npm run deploy:branch # build for the dev project and deploy it to a 7-day preview address named after the branch
npm run test:unit    # the story editor's plan, recording set progress, choosing a set, picking what to play and the invite message
npm run test:rules   # the security rules tests (tests/rules.test.js), against the Firestore emulator
npm run lint         # ESLint (eslint.config.js): errors fail, effect-dependency warnings don't
```

`npm run dev:local` starts the Firestore and Auth emulators (project `demo-fast-app`, with the real `firestore.rules`), restores `.firebase/local-emulators/` or runs `scripts/seed.js` on the first run, then starts Vite in `emulator` mode.
It needs Java 21 or newer.
Ctrl+C exports local Auth and Firestore data before shutdown so the next run can restore it.
The Emulator UI at http://127.0.0.1:4000 shows the local database and accounts, and the links in emails Firebase would have sent.
The seed writes through the security rules, the way the app does, so a data model change the rules reject makes it fail.

Phones only allow the microphone over HTTPS.
`npm run dev:mobile` prints a `Network: https://...` address for a phone on the same Wi-Fi; its certificate is self-signed, so tap through the warning the first time.

The security rules have tests (`npm run test:rules`), as do the story editor's plan, recording set progress, picking what to play and the invite message with its email and text links (`npm run test:unit`).
`npm run lint` runs ESLint's recommended rules and the classic React hooks rules.
It allows warnings (the `react-hooks/exhaustive-deps` ones are mostly deliberate), but fix any error.
`package.json` overrides `@grpc/grpc-js`; see [Dependency notes](README.md#dependency-notes) before changing Firebase versions.
Check changes by running the app with `npm run dev:local` and using it.

### Deploy

CI (`.github/workflows/ci.yml`) deploys every push to `main` to the dev project after the checks pass, and gives each pull request a preview address; see "CI and deploys" in `README.md`.
`main` isn't protected, so check a pull request (its checks, its preview and its changes) before merging it: merging deploys it.
Never deploy the live project from CI.

Only people added to the Firebase project can deploy.
The Firebase CLI is a dev dependency, so `npx firebase` uses the version in `package-lock.json`.

Try changes on the **dev project** first (`fast-app-cs499-dev`, https://fast-app-cs499-dev.web.app).
It has its own database, accounts and site, so nothing there touches the live app:

```bash
npm run deploy:dev
```

For a branch, `npm run deploy:branch` gives it a temporary address of its own on the dev project (a preview channel named after the branch, for 7 days), without replacing the dev site.
Put that address in the pull request.
A preview channel shares the dev project's database and rules, so a branch that changes `firestore.rules` or `firestore.indexes.json` needs `npm run deploy:dev` too, which changes them for everyone using the dev project.

The **live project**, only when asked:

```bash
npm run build
npx firebase deploy --only firestore,hosting --project fast-app-cs499
```

`npm run build` must be the last build before a live deploy: `dist/` from `npm run build:dev` points at the dev project.

## What the app does

- **Sign in**: "Continue with Google", or "Continue with email" (sign in, create an account, or reset the password).
A new email account gets an email to confirm its address, which it needs before joining a care team.
- **Care teams** (a "group" in the code, a "treatment" in the project doc): one patient's care team.
Someone with no care team starts one by entering their loved one's name, and becomes its **lead caregiver** (the group's owner).
Everyone else is a **member** with one of the 4 access levels from slide 4 (`src/access.js`), chosen when they're invited:
  - **Administrator**: invite and remove people and change their access, record and edit stories, and play them.
  - **Clinician**: record and edit stories, and play them (the clinician's review and approval aren't built yet).
  - **Record and edit stories**: record, listen to, edit and move stories.
  - **Play stories**: play story sets
The lead caregiver can do everything.
Members who joined before access levels count as Record and edit stories.
The app hides what someone's level doesn't include, and the rules enforce it.
- **Care team screen**: the lead caregiver, the family and friends with each person's access level, and (for the lead caregiver and administrators) invites not yet accepted.
The lead caregiver or an administrator invites someone by email address with an access level, then sends the invite from their own phone or computer: **Email** opens their email app and **Text** opens Messages, each with the invite message filled in (the link, the 3 steps to join, and a tip to bookmark the link), and the message can also be copied with one tap.
The app doesn't send email itself, since Firebase's free plan can't.
They can send an invite again (the same Email or Text choice), copy its link, cancel it, change a member's access, or remove a member.
Nobody can change their own access or the lead caregiver's.
- **Invite links** (`?group=<groupId>&invite=<inviteId>`) open a join screen after signing in: who invited you to whose care team, and **Join**.
Only someone signed in with the invited email address, confirmed, can use it, and joining uses it up.
Join gets a fresh sign-in token first: opening the app reloads the account, so it can show the address as confirmed while the token the rules check still says it isn't, for up to an hour.
Once someone has joined, the same link just opens the app, which is why the invite message says to bookmark it.
- **Your care teams**: switch between the care teams you're on, or start another.
The current one is in the URL as `?group=<groupId>`; without it the app opens the one used last on that device.
- **Home**: whose care team it is, then playback progress (the client asked to remove the "N of 4 sets ready" card).
Playback progress shows today's distinct completed sets, total completed sessions toward 168, and days with all four sets completed, across the care team.
Set totals and the Listen screen include only the current care team's stories.
On a phone, **Menu** (top right) shows your account and the screens your access level allows, plus Your care teams and Sign out.
- **Record a story**: pick a set; each shows its stories, total and time left to go, with a bar from 0:00 to 11:00 and the 9:00 to 11:00 target shaded.
A set in range shows "Ready" and can't take more stories.
- **Recording a story**, in 3 steps (shown under the set's name at the top).
A guide to recording opens over the screen the first time on each device, and from **Instructions** (top right) after that.
  1. Record the storyteller saying the patient's name 3 times.
  2. Record the story.
The timer continues from the name clip, so it shows the whole story's length toward 5:00.
The limit is 5:00, or the set's room if that's less.
One line under the bar shows the time left; 30 seconds before the limit the bar turns yellow and it adds "Start wrapping up.", and past the limit the bar turns red and it says "Finish your story now."
When the set has 5:00 or less of room left, the bar marks the 9:00 minimum and 11:00 maximum, and the time left counts to 11:00 ("left in this set").
Finish waits a second after starting, so a double tap can't end the recording.
  3. Listen back, enter the title, storyteller, relationship and affect, then **Add story** or **Delete recording**.
An **Edit** button opens the story editor.
- **Too long, or doesn't fit**: a story over 5:00, or one that would take its set over 11:00, offers **Edit to fit** (recommended) or **Record it again** (keeping the name clip).
- **Story editor**, from "Edit to fit", the Edit button on the details step, or a saved story's ⋯ → Edit:
  - A readout shows the length with the name before and after ("5:21 → 4:58") and whether it fits.
  - **Trim** the start and end by dragging the purple handles on the waveform (or with the arrow keys).
  - **Shorten long pauses**: one switch shortens every silence over 1½ seconds to half a second.
  - **Speed up or cut a part**: drag across part of the waveform, then play it at 1.1× or 1.2× (the voice keeps its natural pitch) or cut it.
  - **Add or record over a part**: tap a spot on the waveform and record a new part there, or drag across a part and record something in its place. Added parts show as red marks and can be moved afterwards: drag a mark, or a part recorded over by its box (or its edges, to change what it replaces), with **Listen** playing a few seconds either side; each can be removed (a part recorded over comes back).
  - **Play** the edited story before saving; **Undo all changes** starts over.
  - The English transcript is created automatically in the editor, highlights each word during playback, and lets you tap a word to seek there.
The speech model downloads in the background when the app opens, and the transcript is not saved.
  - Saving processes the audio in the browser and stores the story as MP3.
An edited saved story replaces the old one in one step, so it's never half saved, and the earlier version goes to Recently deleted.
- **Listen**: every set under Happy events and Challenging events, each with a whole-set player, its target status, and its stories.
Each story has an **Edit** button, and its **⋯** opens **Move** and **Delete** (asks first).
**Recently deleted**, at the end of Listen, keeps deleted stories (and the earlier versions of edited ones) for 30 days: each can be played and **Restore**d to its set, or to the other set of its affect if that one is full.
**Rearrange** (top right) or **Move**: tap a story, then a story in any other set to swap them, or **Move here** in the set you want.
This works across affects, so a story saved as happy can be moved to a challenging set, and the swap exchanges their affects.
A move or swap is only offered when both sets stay at or under 11:00.
Only one player plays at a time, and every story's audio downloads in the background when the screen opens, so play starts right away.
The set and individual story players have seek bars that move through the name and story recordings.
- **Play Stories** (Home, or Play in the menu), in 4 steps, in the order of slides 26 and 27.
For testing, any set with stories can be played; later, playing opens only once all 4 sets are approved.
  1. **Is Sam awake?**: tick the signs of being awake.
With none, the app suggests waiting an hour or gently waking them, and offers **Continue** or **Not now**.
  2. **Get ready**: a sound check that plays a story preview in a dialog if the patient needs a hearing accommodation, or a short chime otherwise; and a checklist (hearing aid in place if they use one, the patient told, earbuds in, door closed and room quiet, out of view).
Continue stays greyed out until every item is ticked.
  3. **Playing**: a random set not yet played today, its stories shuffled, with the time left.
The session is saved when Play is first tapped and marked as ended if the set plays to the end, which ends with "Take the earbuds out".
  4. **How is Sam now?**: after the earbuds come out, **More**, **Same** or **Less** for each of 9 behaviors compared to before the stories (the 7 signs of being awake, answering questions about the room and showing how to use an object), then whether the patient became agitated.
**Yes** suggests stopping the sessions for now and checking again each week.
Done stays greyed out until every question is answered, and the answers are saved on the session.
Once every set with stories has played that day, Play says the next session is tomorrow.
- The phone's back button moves between screens.

### On a computer

In a window at least 960 px wide (`@media (min-width: 60rem)` in `src/styles.css`), a sidebar on the left replaces the Menu and Back buttons.
Home also shows the 4 sets, each with its own Record button, and the sets sit in two columns, happy beside challenging.
Recording, editing and playing use a narrower, focused page (42rem), and the sidebar is locked until the story or session is finished or canceled.

### Design

"Soft Modern": flat pastel cards with soft shadows, pill buttons, plenty of space, and the Figtree typeface (bundled with the app, so it works offline).
The colors carry meaning: peach for happy stories, sky blue for challenging stories, mint for a set in range, indigo for actions, and red for recording and deleting.
It follows the system's light or dark setting, with both palettes defined once at the top of `src/styles.css`.
Buttons are at least 44 px tall.
The design canvas linked above has every screen on phone and computer, the reasoning behind each decision, and the accounts screens as built (sign-in, care teams and invites).
[docs/design.md](docs/design.md) has the same decisions in writing, plus the color meanings and wording rules.

## Not built yet

[docs/roadmap.md](docs/roadmap.md) has suggested approaches for each of these.

- Handing over the lead, renaming or deleting a care team, and invites that expire (doc slides 4 and 6).
- The clinician's own tools (the eligibility survey, comments and approval) for the Clinician access level.
- The setup questions about a clinician (slide 3).
- The eligibility survey.
- Editing a story's title, storyteller or relationship after it's saved.
- Clinician comments and approval, and automatically regrouping stories to fit the targets.
- The rest of playing: the approval gate, play instructions, the 2-hour warning and reminders.
- Showing the answers to the questions after each session; they're saved, but where to show them is a question for the client.

## Firebase

- **Project:** `fast-app-cs499` ("FAST app"), on the free Spark plan.
- **Web app:** "FASTapp".
Its config is in `.env`; it identifies the project and is not a secret.
- **Authentication:** Firebase Authentication with the Google and Email/Password providers (both free on Spark).
They must be turned on in the Firebase console before the sign-in screen works on the live site.
- **Database:** Cloud Firestore, Standard edition, location `nam5`, used through Firestore Lite (one-off reads and writes, no live listeners).
- **Hosting:** https://fast-app-cs499.web.app (serves the `dist` build).
- **Dev project:** `fast-app-cs499-dev` ("FAST app dev", alias `dev` in `.firebaserc`), at https://fast-app-cs499-dev.web.app, with the same rules, indexes and sign-in providers, and its own data.
The Hosting target `app` maps to each project's matching site ID in `.firebaserc`.

### Configuration

`src/firebase.js` reads the Firebase config from Vite environment variables (`VITE_FIREBASE_*`).
- `.env` (committed): the shared `fast-app-cs499` project, used by `npm run dev`, `npm run dev:mobile` and `npm run build`.
- `.env.dev` (committed): the dev project, for `npm run build:dev`, `npm run deploy:dev` and `npm run dev:remote` (Vite's `dev` mode).
- `.env.local` (not committed): a fork's own project, overriding `.env`.
- `.env.emulator` (committed): `npm run dev:local`, with project `demo-fast-app` and `VITE_FIRESTORE_EMULATOR` and `VITE_AUTH_EMULATOR` set, which connect to the emulators and add "(local)" to the page title.
It takes priority over `.env.local`, so local runs never reach a real project.

The emulators' ports are in `firebase.json`.
The seed's demo accounts (`ann@`, `jeff@` and `mia@example.com`, password `password`) are listed in the README.
The README explains how to run a fork on its own Firebase project.

### Data model

```
groups/{groupId}                         id, name (the patient's), ownerId (the lead caregiver), createdAt, updatedAt,
                                         hearingAid (once answered)
groups/{groupId}/members/{uid}           uid, name, email, joinedAt, access (the access level),
                                         invite (the invite accepted, if any)
groups/{groupId}/invites/{inviteId}      email, groupName, invitedBy, invitedByName, access, createdAt
groups/{groupId}/sessions/{id}           playedBy, affect, setNumber, day ("YYYY-MM-DD"), startedAt,
                                         prepared (checklist keys), awake (signs of being awake),
                                         endedAt (once the set has played to the end),
                                         after (the answers after it: changes, agitated)
treatments/demo/stories/{id}             title, storyteller, relationship, affect, setNumber,
                                         group, nameDuration, storyDuration, type, nameSize, size,
                                         chunkCount, createdAt, and once deleted: deletedAt,
                                         deletedBy, replacedBy (the edited story, after an edit)
treatments/demo/stories/{id}/chunks/{i}  data: up to 1 MB of audio
```

A group is one patient's care team.
Group IDs use lowercase letters, numbers and hyphens; the app makes 20 random ones, and the seed uses `default`, `family-a` and `family-b`.
A group and its owner's member document are created in one batch, and joining writes the member document and deletes the invite in one batch.
Each person finds their groups with a collection group query on `members` by `uid`, which needs the index in `firestore.indexes.json` (the emulator doesn't, so only a real project shows it missing).
Every story names its group in `group`, and `listStories(groupId)` queries `where('group', '==', groupId)`.
Stories saved before groups existed (on the live database) have no `group` and can't be read until a one-off update gives them one.

Cloud Storage needs the paid Blaze plan, so the audio is stored in Firestore, split into 1 MB chunk documents.
The name clip and the story clip are stored back to back, and `nameSize` says where to split them.
Durations are in milliseconds and are measured while recording, because some browsers save recordings without a readable length.
Every time shown for a story or a set includes the story's name clip, since the patient hears it too, and the 5:00 limit counts it as well.

Audio is recorded at 64 kbps, so a 5 minute story is about 2.4 MB (the limit per story is 5 MB).
A full treatment (4 sets of about 10 minutes) is roughly 20 MB, so the free 1 GiB holds dozens of treatments.

### Security rules

Every request must be signed in.
Only a group's members can read the group, its members and its stories.
What else a member can do depends on their access level (`access` on their member document; none means "stories"): everyone but players saves, moves, deletes and restores stories, and everyone but "stories" members plays sets.
Only the owner and administrators create, list and cancel invites, change members' access and remove members; nobody changes their own access or the owner's, and the owner can't leave or be removed.
Someone joins with exactly the access level of their invite.
Nobody can add themselves to a group except by starting it or accepting an invite for their own confirmed email address.
Stories keep the earlier checks: every field with the right type and limits (including the 5:00 story limit, counting the name clip), saved and deleted only together with all of their audio, and the only edits are moving a story (`affect` and `setNumber`, to a valid affect and set 1 or 2), deleting it (adding `deletedAt` and `deletedBy`) and restoring it.
Members who can play save a session for each set they play, once, and the player adds `endedAt` when it plays to the end, then `after` (the answers to the questions after it); nothing else about a session changes, nobody can delete one, and its checklist answers must come from fixed lists.
The care team sets `hearingAid` at setup.
Any member who can play can update it in Listening settings.
Deleting is a soft delete: a story and its audio can be removed for good only after it has been deleted for 30 days (`RECOVERY_DAYS` in `src/stories.js`, mirrored in the rules).
The free plan can't run scheduled jobs, so the app removes expired stories whenever a member loads the stories (`removeExpiredStories()`).
Everything else is denied.
`npm run test:rules` checks all of this; add a test with every rules change.

## Code map

[docs/architecture.md](docs/architecture.md) explains how these fit together.

- `src/App.jsx`: the menu, and moving between screens (each screen is a browser history entry).
- `src/NavBar.jsx`: the top bar with its text buttons.
- `src/Sidebar.jsx`: the sidebar shown on a computer.
- `src/Home.jsx`: the home screen.
- `src/StorySets.jsx`: the Record a story screen, the set cards (also on Home on a computer), and the set progress bar.
- `src/RecordStory.jsx`: the recording steps and the too-long screens.
- `src/RecorderControls.jsx`: the recorder's card and buttons, shared by recording a story and adding a part in the editor.
- `src/RecordingGuide.jsx`: the How to record a story dialog.
- `src/useRecorder.js`: records one clip from the microphone, with pause and a timer.
- `src/LiveWaveform.jsx`: the live volume bars shown while recording.
- `src/StoryEditor.jsx`: the story editor screen; `src/EditStory.jsx` opens a saved story in it.
- `src/audioEdit.js`: the editing engine: decoding, finding pauses, the edit plan, time-stretching (SoundTouch) and MP3 encoding (LAME).
- `src/transcribe.js` and `src/transcribe.worker.js`: create word-timestamped English transcripts on-device with Transformers.js and Whisper.
- `src/StoryLibrary.jsx`: the Listen screen: play, rearrange, move and delete stories.
- `src/PlaySession.jsx`: playing a set to the patient: the checklists, then the set.
- `src/playing.js`: the playing rules: the checklist items, the signs of being awake, and picking a random set and story order.
- `src/sessions.js`: saves and lists the sessions played, in Firestore.
- `src/playbackProgress.js`: calculates Home playback progress from completed sessions.
- `src/chime.js`: makes the sound check's chime, as a WAV file.
- `src/ClipPlayer.jsx`: plays several clips back to back as one, as a full player or a compact row.
- `src/audioCache.js`: keeps loaded audio in memory so replays don't download again.
- `src/stories.js`: the FAST rules (9:00 to 11:00 per set, 5:00 per story, relationships) and time formatting.
- `src/auth.js`: signing in and out (Google, email and password), the `useUser()` hook, and friendly sign-in error messages.
- `src/group.js`: care teams in Firestore: listing yours, starting one, members, invites, joining, access levels, removing and leaving.
- `src/access.js`: the 4 access levels and what each allows.
- `src/SignIn.jsx`: the sign-in screen (with its welcome panel on a computer).
- `src/JoinGroup.jsx`: the screen an invite link opens.
- `src/CareTeam.jsx`: the Care team screen, the Invite someone screen, and sending an invite by email or text.
- `src/inviteMessage.js`: the invite message, and the mailto: and sms: links that open it in the sender's email app or Messages.
- `src/CareTeams.jsx`: the Your care teams and Start a care team screens.
- `src/storage.js`: saves, lists, loads, moves, swaps, replaces (after an edit) and deletes stories in Firestore.
- `src/firebase.js`: connects to Firebase with the config from the `.env` files, or to the emulator.
- `src/audio.js`: picks a recording format the browser supports.
- `src/icons.jsx`: the small inline icons.
- `src/styles.css`: the stylesheet, with light and dark colors defined once at the top and the computer layout at the end.
- `scripts/seed.js`: fills the local emulators with demo accounts, care teams, invites and sample stories (the ones in the design canvas), spoken by the Mac's built-in voices (`say`), or a voice-like hum on other computers.
- `firestore.rules`: the security rules, which are also the data model's schema.
- `tests/rules.test.js`: the security rules tests.
- `tests/*.test.js` (the others): unit tests for plain logic, such as `tests/inviteMessage.test.js` for the invite message and its links.
- `docs/`: onboarding docs (requirements, architecture, design, roadmap).

## Third-party audio code

The story editor uses [SoundTouchJS](https://github.com/cutterbl/SoundTouchJS) (LGPL-2.1) to speed up speech without changing its pitch, [wasm-media-encoders](https://github.com/arseneyr/wasm-media-encoders) (MIT, containing the LGPL LAME encoder) to save MP3, and [Transformers.js](https://github.com/huggingface/transformers.js) with [Whisper tiny English](https://huggingface.co/Xenova/whisper-tiny.en) (Apache-2.0) for on-device transcripts.
SoundTouchJS and the MP3 encoder load only when the editor needs them; the speech model starts loading when the app opens.
