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

## Voice adapter (server/src/adapters/voice.ts), Phase 3
- ElevenLabs agent uses a Custom LLM at `https://<tunnel>/voice/v1` (we serve `/voice/v1/chat/completions` and `/voice/chat/completions`), OpenAI Chat Completions format, streamed as SSE. Non-streaming JSON is answered too.
- ElevenLabs sends the whole conversation but no dependable conversation id, so a voice call is keyed by an explicit id if present (`elevenlabs_extra_body`/`custom_llm_extra_body` `conversation_id`, or `user_id`), else by the caller's first line. One live voice call at a time is assumed. `from` is `voice:<id>` (the core skips the known-scam-number check for `voice:`).
- Only a request with a new caller line calls `handleTurn`; a retry of the same history replays the last answer, so ElevenLabs retries never double a transcript line.
- Two replies (the handoff) are joined with " ... " into one spoken response, as the doc says.
- When the core ends the call (take-message or "bye"), we answer with the `end_call` tool and the farewell in its `message`, if the agent offers that tool.
- Keep-alive SSE comments every second while the core works, so a slow LLM turn doesn't look dead.
- Phone hang-up: ElevenLabs doesn't tell the custom LLM. `POST /voice/hangup` ends open voice calls (for a post-call webhook, if we set one); otherwise the End call button or the 5-minute idle timer.
- Optional `VOICE_LLM_SECRET`: if set, requests need `Authorization: Bearer <secret>` (set the same value as the agent's Custom LLM API key). Needs adding to `.env.example` (A owns it).
- Known gap (core, A): the agent's spoken greeting isn't in the transcript, and the first screening reply re-introduces the assistant ("Hi, this is Maria's assistant...") right after the greeting. The doc's fix is for the voice adapter to add the greeting as the first assistant turn, which needs a core function to append an agent turn.
- Phase 3 is a browser call (no phone number; Photon voice needs a card on file and a non-shared line). "Call Maria's line" in the dashboard header starts an ElevenLabs web SDK session (`@elevenlabs/client`); hidden in fake mode.
- `GET /voice/session` (voice adapter) returns a signed URL when `ELEVENLABS_API_KEY` is set (private agent, key stays on the server), else `{ agentId }` (agent must be public). Vite proxies `/voice` to the server.
- When the browser call disconnects, the dashboard ends any open `voice` call through `POST /api/call/:id/end`.
- No `customLlmExtraBody` is sent (it needs an override enabled in the agent's Security tab); calls are keyed by the caller's first line.
- Two voices on calls: the agent default voice is the assistant; after the handoff (the only turn with two replies) every reply is wrapped in `<Maria>...</Maria>`, which ElevenLabs multi-voice speaks in the "Maria" supported voice. Label overridable with `ELEVENLABS_PERSONA_LABEL`. The dashboard transcript never contains the tags.

## Demo cases: calling from a known scam number (browser call)
- The dashboard's "Call Maria's line" has a "From a new number / From a known scam number" choice. New number = cases 1 (legit) and 2 (unknown scam): a random `voice:` caller, screened by the assistant.
- Known scam number = case 3. The browser passes `{ caller, known: true }` as the ElevenLabs `customLlmExtraBody`, and the voice route uses that number as the call's `from`. The core still decides the mode: it starts the call in bait only if the database already has an ended bait call from that number.
- The number is `DEMO_KNOWN_SCAM_NUMBER` (default +17185550142, one of the seeded network reports for $HarborviewSecure). Maria's voice is `ELEVENLABS_MARIA_VOICE_ID`.
- For a known-number call, the session overrides the agent's first message to "Hello?" and its voice to Maria's, because she answers herself. The assistant greeting isn't added to the transcript. The agent has overrides enabled for first_message, tts.voice_id and custom_llm_extra_body.
- Every browser session sends a fresh `session` id, so a rehearsal that repeats the same opening line starts a new call instead of replaying the old one.

## Dashboard redesign (clarity pass)
- A status banner under the call header says in one plain line what is happening now (screening, scam detected and Ploy talking as Maria, payee found, scam stopped, message taken), with a step row. Banner wording and the call list summary come from one function (`callStatus`).
- Speaker colours are fixed across the page: caller grey, Maria's assistant blue, Ploy as Maria purple. The handoff divider says why the call was put through.
- The scam meter shows a verdict word. The bands are my choice, not from the doc: under 50 "Looks safe", 50 to 79 "Suspicious", 80 and over "Scam". 80 is the existing handoff threshold.
- Extracted details are grouped as "Who they say they are", "What they want" and "Pressure they used", plus a "Where they want the money sent" box. Missing values show "Not yet" so the audience can watch them fill in.
- The result cards are titled "What Ploy did" and numbered 1 to 3 (payee blocked, fraud report, Maria told).
- Second pass (Ria's feedback): no tagline and no call list. One panel holds the call: header, status banner, then the transcript with the scam check beside it. With no recent call (last 6 hours), the panel shows a big green phone button, "Call Maria's line", with a New number / Known scam number toggle. During a call, the header has the hang-up button; after a call, it has a small phone button for the next one. Reset demo is an icon that resets on one click, with no confirmation (Ria asked for this, overriding the brief's confirm step). The voice session lives in a provider so moving the controls doesn't drop the call.
- Reset hangs up a live browser call first. Otherwise the call keeps talking and opens a new call right after the reset. If End call gets a 404 (the call was deleted by a reset), the header says so instead of showing the raw error.
- Shared Atlas cluster: each machine should set its own `MONGODB_DB`. Otherwise one person's reset or `demo:replay` wipes everyone's calls; that's what caused the End call 404s.
- Third pass: no "New number / Known scam number" toggle and no "Call Maria's line" text. The idle screen has a "Caller's number" field above a green phone button; the call header has a smaller field and button for the next call. The number is sent as the call's `from`; empty means an unknown caller with no number. The browser treats a number as known with the server's rule (an earlier call from it ended in bait mode), and then Maria answers "Hello?" in her own voice. The demo's known number is the seeded (718) 555-0142.
- The agent has no opening line (first_message is empty), so every call waits for the caller to speak first. The first reply, from the assistant or from Maria on a known number, is generated by Ploy's server and appears in the transcript. A known number only changes the session's voice to Maria's.
- For a known scam number the scam check never shows below 80, and its first reason is "This number was caught in an earlier scam call". The meter does this on display only. The core's stored maxScore is unchanged, so the core never needs it.
- Audio unlock: the green button plays a silent sound synchronously in the click, before any await. Without it, Safari could block the SDK's later-created audio output. ElevenLabs had generated Maria's audio, but the browser played nothing.

## Vercel (ploy-ivory.vercel.app)
- Vercel serves only the dashboard, built from `web/`. The server stays on the demo laptop. `web/vercel.json` forwards `/api`, `/voice` and `/socket.io` to the laptop's Cloudflare quick tunnel, and sends every other path to the app (so `/caller` works).
- Vercel can't forward websockets, so on Vercel Socket.IO stays on HTTP long-polling. Local dev is unchanged.
- The quick tunnel's address changes whenever cloudflared restarts. When that happens, update the address in `web/vercel.json` and in the ElevenLabs agent's custom LLM URL.
