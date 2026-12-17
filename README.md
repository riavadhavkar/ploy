# ploy

**Block the payee, not the number.**

Ploy answers unknown calls for older adults. Scammers think they've found an easy grandma. They've found an AI that asks "how exactly do I send it, dear?" until they hand over their payment account, which Ploy then freezes.

Built at the tokens& Agentic Finance Hack (NYC, Dec 5 2026) by Team 18.

Phone scammers have a great business model: spoof a number, scare a grandma, collect $2,000 on Cash App, repeat. Blocking their number is like blocking one ant. They have more numbers. What they don't have is a lot of payment accounts. ploy answers unknown callers for Maria, 68, and plays along when a caller turns out to be a scammer. Once the scammer names the payee (a Cash App tag, Zelle email, or similar), ploy puts a hold on that payee, drafts a fraud report for Maria to approve and tells her what happened.

![ploy dashboard during a stopped bail scam](docs/dashboard.png)

- **Live dashboard:** https://ploy-ivory.vercel.app (needs the demo server running; see "Running it" below)
- **Demo video:** https://www.loom.com/share/c3d5d309eedb41bb87ec35a8db64fc64
- **Hackathon project page:** https://tokensand.com/p/ploy

## How it works

1. **Saved contacts ring straight through.** Their calls never go to the LLM.
2. **Unknown callers get Maria's assistant.** It asks who's calling and why, and real callers leave a message.
3. **Every caller line is scored.** An extractor pulls out a scam score, the scam type, the reasons, and what the caller wants: amount, payment method, payee.
4. **At 80, ploy takes over as Maria.** The assistant says "One moment, I'll put you through", and the call switches to a second voice. "Maria", 68, is warm, chatty, can't find her glasses, and very curious about exactly how to send that money. The scammer, sensing victory, spells out their payee. Slowly. Twice.
5. **The payee is the evidence.** ploy normalizes the handle and links it to earlier reports of the same payee from other numbers.
6. **When the call ends:**
   - The payee is held, so a mock Cash App payment to it returns `HELD`.
   - A fraud report is drafted but not sent until Maria approves it.
   - Maria gets a plain-language alert.
7. **Known scam numbers skip the assistant.** A number that was caught before goes straight to "Maria".

### Guardrails in code, not in the prompt

Trustworthy, unlike our callers. The dashboard shows what the agent is thinking, live.

- Contacts never reach an LLM.
- Bait replies are checked by a guard. ploy never shares real personal data and never claims a payment went through.
- Bait mode is one-way: once a caller is flagged, the call stays flagged.
- Holds can be released, and fraud reports need Maria's approval. Nothing is sent to a real bank or agency. All money movement is mocked.

## Architecture

```
iMessage ── Photon 2.0 event stream ──┐
Browser voice call ── ElevenLabs Agent │ (Custom LLM -> /voice/v1, OpenAI-style SSE)
Test caller page (/caller) ───────────┤
                                      v
                    Fastify server: handleTurn(channel, from, text)
                    per-caller queue -> contact check -> screening / bait reply
                    + extractor (DeepSeek) -> guard -> payee link -> hold, report, alert
                                      |                       |
                                 MongoDB Atlas           Socket.IO events
                                                              v
                                           React dashboard (Vite, Tailwind)
```

- **Channels.** Every channel feeds the same `handleTurn`.
  - iMessage arrives through Photon 2.0's event stream. Replies go out with `sendMessage`, with typing indicators and idempotency keys.
  - Voice uses an ElevenLabs Agent whose Custom LLM is ploy's `/voice/v1` endpoint. The assistant and "Maria" are two voices in the same call: Maria's lines are wrapped in voice tags.
- **Core.** The server is TypeScript and Fastify. Each caller's turns run in order through a queue.
  - The screening reply and the extractor run in parallel on DeepSeek.
  - Mode changes are decided in code: `screening`, `bait`, `message_taken` or `trusted`.
- **Data.** MongoDB holds calls, contacts, earlier scam reports, payee holds, fraud reports, alerts, mock transactions, and a cache of claim checks.
- **Fact checks.** These are optional. When `YOUCOM_API_KEY` is set, the caller's claims are checked with You.com search and shown with sources.
- **Dashboard.** React 19 with Tailwind 4, updated live over Socket.IO.
  - A status line says what's happening on the call, with progress steps.
  - The transcript is colour-coded by speaker.
  - A scam check shows the score, a verdict and the reasons.
  - The caller details show who they claim to be, what they want, and where the money should go.
  - After the call, "What ploy did" lists the hold, the report and the alert.

## Running it

Requires Node 22 or newer.

```bash
git clone https://github.com/riavadhavkar/ploy && cd ploy
npm install
cp .env.example .env      # fill in what you have (see below)
npm run dev               # server on :3001, dashboard on http://localhost:5173
npm run demo:reset        # clear calls and load the demo data
```

`.env`:

| Variable | Needed for |
|---|---|
| `DEEPSEEK_API_KEY` | Replies and scoring. With `PLOY_FAKE_LLM=1`, keyword rules are used instead. |
| `MONGODB_URI`, `MONGODB_DB` | Atlas. Leave `MONGODB_URI` empty to use an in-memory database. Use your own `MONGODB_DB` on a shared cluster. |
| `PHOTON_API_KEY`, `PHOTON_PROJECT_ID`, `PHOTON_AGENT_HANDLE`, `PHOTON_ALLOWED_SENDERS` | iMessage via Photon 2.0 |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID` | Browser voice calls (the green phone button) |
| `YOUCOM_API_KEY` | Optional: cited fact checks |

**Without any keys:**
- `npm run dev:fake -w web` plays scripted calls in the dashboard.
- `PLOY_FAKE_LLM=1 npm run dev`, then `npm run demo:replay`, runs a scam call through the real server.

**Voice calls:**
1. Expose the server with `cloudflared tunnel --url http://localhost:3001`.
2. Set the ElevenLabs agent's Custom LLM URL to `https://<tunnel>/voice/v1`.
3. On the dashboard, type a caller number and press the green phone button.

The demo's known scam number is **(718) 555-0142**.

**Vercel:** the dashboard in `web/` deploys as a static site. `web/vercel.json` forwards `/api`, `/voice` and `/socket.io` to the server's tunnel.

## Demo script

1. **Legit call:** a new number. A pharmacy reminder gets screened and a message is taken.
2. **Unknown scam:** a new number. A "Harborview Bank fraud department" or "grandson in jail" call:
   - crosses 80 and is put through to "Maria"
   - names its payee
   - matches 2 earlier reports
   - ends with the payee held
3. **Known scam:** (718) 555-0142. "Maria" answers directly and the scam check starts at 80 or above.

## Tools

Photon 2.0 (iMessage), ElevenLabs Agents (voice), DeepSeek (LLM), MongoDB Atlas, You.com (fact checks, optional), Fastify, Socket.IO, React, Vite, Tailwind, Vercel, Cloudflare Tunnel.

No real money was harmed. Several scammers' afternoons were.

## Team

- Ria Vadhavkar
- David Zhao
