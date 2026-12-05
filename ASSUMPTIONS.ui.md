# Slice B (UI and adapters): assumptions

Ambiguous calls made while building, simplest option that keeps the demo working.

## Contracts
- `web/` imports all types from `@ploy/shared` (fakeTypes.ts deleted at 12:40 once A pushed; the shapes matched exactly).
- `call:started` carries no timestamps, so the dashboard uses the browser clock for `startedAt`/`lastTurnAt` until the next `GET /api/calls` replaces it. Same for `endedAt` on `call:ended`.
- Events for a call the dashboard doesn't know trigger a `GET /api/calls` resync (covers opening the page mid-call).
- `turn:new` is de-duplicated by `at` + `speaker` + `text`, `evidence:new` by `claim`, so a reload racing an event can't double a line.
- `web/package-lock.json` removed; the root workspace lockfile covers web.

## Dashboard
- Layout follows `design/scam-live.png` (only the live mockup exists; there is no `scam-ended.png` yet). Result cards and the Cash App test sit under the transcript in the center column.
- Channel labels in the call list: `sms` = "Text", `mock` = "Test line", `voice` = "Voice".
- Caller display: `+1XXXXXXXXXX` as `(XXX) XXX-XXXX`; `mock:<label>` as "Test caller (<label>)"; `voice:*` as "Web voice call"; emails as-is; contacts show `contactName`.
- Auto-select: every `call:started` selects the new call; on load/reconnect the newest call is selected unless the current selection still exists.
- Handoff divider "Put through to Ploy as Maria" goes before the first `persona` turn. A "Call ended" divider closes ended transcripts.
- Typing indicator label follows the current mode ("Ploy as Maria" in bait, "Assistant" otherwise).
- Scam meter: red only at or above the 0.8 threshold, gray below. Trusted calls show "Saved contact... no AI" instead of a meter.
- Payee link heading counts `linked` items and says "reports" (the seed only has network reports).
- "Why" lines: hold card uses `hold.reason`; the report and alert cards use fixed explanatory text (the API gives no reason field for them).
- Cash App test is prefilled from the latest hold, held or released, so a released hold can demo `SENT`. Hidden until a hold exists. Amount fixed at $2,000.
- Reset demo confirms inline ("Clear all calls and holds? Yes, reset / Cancel"), no browser dialog. State clears on the `demo:reset` event, not on the HTTP response.
- End call, Release hold and Approve show inline errors if the request fails; End call relies on the `call:ended` event to update.

## Fake mode (`VITE_FAKE=1`, `npm run dev:fake` in `web/`)
- Auto-plays the legit call, then the scam call, once on load; header buttons replay either. The scam call ends itself 4s after the last line, like `replay.ts`.
- Fake numbers: scam `+16465550187`, legit `+12125550130`; linked reports from `+17185550142` (Nov 27) and `+13475550199` (Nov 29), matching the mockup.
- Assistant replies between scam turns 1-3 and the persona lines are invented to look realistic; the real ones come from the server's prompts.

## /caller page
- Always posts to `POST /api/call/new/turn` (as the brief says) with `from = mock:<label>`, default `mock:caller-page`, editable before the call starts. The core finds the open call by `from`.
- Multiple replies are shown 1.5s apart. Script lines from the doc are one tap away under "Script lines" for the live fallback.

## Open questions
- Photon: the brief says use stable `spectrum-ts`; the design doc and the hackathon rules say Photon 2.0 (`@photon-ai/api`). Flagged to the team; adapter not started.

## scripts/replay.ts
- Runs with plain `node scripts/replay.ts` (Node 22.6+ strips types), no dependencies, so it works before A's workspace config exists. A's root `demo:replay` can call `npm run seed && node scripts/replay.ts --script scam`.
- Default `--from`: scam `+16465550187`, legit `+12125550130` (fake numbers matching fake mode). Because these aren't `mock:` numbers, a second scam replay without a seed/reset starts as a known scam number; `demo:replay` seeds first.
- Server URL: `--base`, else `REPLAY_BASE_URL`, else `http://localhost:$PORT` (default 3001).
- If a turn returns `ended: true` (legit message taken, or "bye"), the script stops sending and still calls `/end` (idempotent) to print the outcome.

## Photon adapter (server/src/adapters/photon.ts)
- Photon 2.0 (`@photon-ai/api` + Socket.IO event stream), as the design doc says. Decided with Ria at 11:15; overrides the earlier brief's spectrum-ts note.
- `handleTurn` is injected by `adapters/index.ts` instead of imported, so the adapter never touches `core/` and can be tested with a stub.
- Stream cursor kept in memory, not Mongo: a reconnect resumes after the last handled event; a server restart starts live (`startSeq: 0`), so old rehearsal texts are never replayed into new calls. Duplicates also skipped by Photon message id.
- Extra env vars (A owns `.env.example`): `PHOTON_AGENT_HANDLE` (the line's number, required) and `PHOTON_ALLOWED_SENDERS` (optional comma list; empty = anyone who can reach the line).
- Sender passed to `handleTurn` is Photon's `sentBy.handle` (E.164 phone or Apple ID email); `normalizePhone` in the core handles both.
- Only 1:1 plain-text iMessages from a person to our line are handled; reactions, attachments, group chats and the agent's own messages are skipped.
- The first reply is threaded to the caller's message (`parentMessageId`), later ones are plain sends. Idempotency key `reply:<message id>:<index>`.
- If one event fails, it's logged and the stream moves past it rather than stalling the call.
- Tested live at 11:17 with a stand-in handleTurn: two paced replies accepted by Photon on the shared line.
- Vite allows `*.vercel.run` hosts (`server.allowedHosts`) so the dashboard can be opened through a Vercel sandbox URL.
- `adapters/index.ts` starts Photon only when its three required env vars are set, passes `handleTurn` in, and stops it on server close. Voice route not registered yet (Phase 3).
