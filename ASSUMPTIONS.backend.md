# Slice A (backend): assumptions

Ambiguous calls made while building, simplest option that keeps the demo working.

## Contracts (`packages/shared`)
- Exports every type in the doc plus the HTTP and Socket.IO payload types slice B mirrored in `web/src/fakeTypes.ts` (`CallBundle`, `TurnRequest`, `TurnResponse`, `EndCallResponse`, `CashAppResponse`, `ServerEvents`, `EVENT_NAMES`), with the same names, so B can swap the import. Also `Outcome`, `HoldMethod`, `ScamType`, `PaymentMethod`, `RecommendedAction`, `CashAppRequest`.
- The package exports TypeScript source (`src/index.ts`); Vite and tsx both read it directly. Import as `@ploy/shared`.
- `normalizePayee(raw, method?)` takes the payment method as an optional second argument so "method is Cash App" can apply.

## Database
- If `MONGODB_URI` is empty, the server starts an in-memory MongoDB (`mongodb-memory-server`) instead of Docker (Docker isn't installed here). Data is lost on restart, and the server seeds on start whenever `contacts` is empty. `npm run seed` needs a real `MONGODB_URI`; with the in-memory DB use `npm run demo:reset`.
- Docs keep `Date` for top-level timestamps and ISO strings for nested ones (transcript turns, score history, linked items), the same as the API shapes. One generic `toApi()` converts `_id` and Dates.

## Core
- The per-call queue is keyed by the normalized caller handle (one open call per handle), so turns that arrive before the call id is known are still serialized. `endCall(callId)` looks up the handle and queues on it.
- A call that reached bait counts as a known scam number for a later call from the same handle (not for `mock:`/`voice:`). The replay script's default scam number is a real-looking phone number, so a second scam replay without a reset starts in bait, as the doc expects.
- The 5-turn limit takes a message even if the score is between 0.5 and 0.8, as the doc says.
- Hold upsert is keyed by `payeeKey`. A repeat scam to the same payee re-holds it and moves `callId` to the newest call.

## LLM calls (DeepSeek only)
- The extractor, replies and evidence summary all run on DeepSeek; `DEEPSEEK_API_KEY` is the only model key. This replaces the doc's original Claude Sonnet and Haiku. Gemini was tried first (free tier) and dropped around 12:15: `gemini-4-hydrogen` returned 503 "high demand" on every call and `gemini-3.8-flash` hung. The Gemini Decision 1 policy gate was removed with it.
- `POST {DEEPSEEK_BASE_URL}/chat/completions` (default `https://api.deepseek.com`), model `deepseek-flash` (DeepSeek-V4.1-Flash, `reasoning_effort: low`, about 1 second per call; override with `DEEPSEEK_MODEL`, or per job with `DEEPSEEK_REPLY_MODEL` / `DEEPSEEK_FAST_MODEL`). Plain `fetch`, no SDK, 20-second request timeout.
- JSON calls (extractor, evidence summary) use `response_format: json_object` with the JSON schema (generated from Zod) written into the system prompt, then the same Zod schema validates. Optional fields are nullable and dropped after parsing. Extractor: 15-second timeout, one retry.
- Latency (measured at about 12:45): DeepSeek thinking is off for every call (`thinking: disabled`), and the reply starts in parallel with the extractor (discarded if the mode changes). Turns went from 3 to 6 s to about 1 to 1.8 s, with the same scores on two scam and two legit replays (0.3 to 0.4, then 0.95 by turn 3, payee linked on turn 5). `DEEPSEEK_JSON_THINKING=1` turns thinking back on for the extractor.
- Replies: 15-second timeout; a timeout, error or empty answer uses the mode's stall line.
- `PLOY_FAKE_LLM=1` swaps in a keyword extractor and canned replies, so the full flow (handoff, payee link, hold, `HELD`) runs without any key. Dev only.
- Checked against the live API at about 12:30: text and JSON mode both answer in about a second. The account lists `deepseek-flash` and `deepseek-v4-pro`; `deepseek-chat` is not available.

## You.com
- Endpoint `https://api.ydc-index.io/v1/search?query=...` with header `X-API-Key` (override the URL with `YOUCOM_SEARCH_URL`). Parses both `{ results: { web: [...] } }` and the older `{ hits: [...] }`. Not yet run against the live API. Skipped when `YOUCOM_API_KEY` is empty.

## Scripts
- `npm run demo:reset` (`scripts/reset.ts`) calls `POST /api/demo/reset` and falls back to `npm run seed`. `npm run demo:replay` = reset, then `scripts/replay.ts --script scam` (B's script ends the call).
- `server/src/adapters/index.ts` is an empty stub for B to fill in.
