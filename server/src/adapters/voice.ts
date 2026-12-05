// Phase 3: voice adapter. ElevenLabs Agents calls this as its "Custom LLM" (OpenAI Chat Completions
// format, streamed back as SSE). Each request's latest caller line goes through the same core as texts:
// handleTurn("voice", "voice:<id>", text). Ploy's replies are spoken by the ElevenLabs agent.
//
// Phone path: caller -> Photon SMS number -> SIP -> ElevenLabs agent -> this route (via a public tunnel).
// ElevenLabs Custom LLM server URL: https://<tunnel>/voice/v1  (we also accept /voice/chat/completions).
import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { TurnResponse } from "@ploy/shared";

type HandleTurn = (channel: "voice", from: string, text: string, callId?: string) => Promise<TurnResponse>;
type EndCall = (callId: string, reason: string) => Promise<unknown>;
type AddGreeting = (channel: "voice", from: string, text: string, callId?: string) => Promise<{ callId: string }>;

type ChatMessage = { role: string; content?: string | { type: string; text?: string }[] | null };
type ChatBody = {
  messages?: ChatMessage[];
  model?: string;
  stream?: boolean;
  tools?: { type: string; function?: { name?: string } }[];
  user_id?: string;
  elevenlabs_extra_body?: Record<string, unknown>;
  custom_llm_extra_body?: Record<string, unknown>;
};

type VoiceCall = { callId?: string; from: string; userTurns: number; lastReply: string; ended: boolean; persona: boolean; known: boolean };

// Spoken between the handoff line and Maria picking up.
const HANDOFF_PAUSE = " ... ";
// The agent's default voice is the assistant; text inside <Maria>...</Maria> is spoken in Maria's voice
// (ElevenLabs multi-voice: conversation_config.tts.supported_voices with label "Maria").
const PERSONA_TAG = process.env.ELEVENLABS_PERSONA_LABEL || "Maria";
const asPersona = (text: string) => `<${PERSONA_TAG}>${text}</${PERSONA_TAG}>`;
const MAX_CALLS = 200;
// Demo case 3: the browser can place the call as a known scam number. That whole session speaks in
// Maria's voice (bait from the first line). Both can be changed in .env.
const KNOWN_SCAM_CALLER = process.env.DEMO_KNOWN_SCAM_NUMBER || "+17185550142";
const MARIA_VOICE_ID = process.env.ELEVENLABS_MARIA_VOICE_ID || "wGcFBfKz5yUQqhqr0mVy";

const textOf = (m?: ChatMessage) =>
  !m?.content ? "" : typeof m.content === "string" ? m.content : m.content.map((p) => p.text ?? "").join(" ");

export function registerVoiceRoute(app: FastifyInstance, deps: { handleTurn: HandleTurn; endCall: EndCall; addGreeting: AddGreeting; secret?: string }) {
  // ElevenLabs sends the whole conversation every time but no reliable conversation id, so a call is
  // keyed by an explicit id when one is sent, else by the caller's first line (one live voice call at a
  // time is the demo case).
  const calls = new Map<string, VoiceCall>();

  async function completions(req: FastifyRequest, reply: FastifyReply) {
    if (deps.secret && req.headers.authorization !== `Bearer ${deps.secret}`) {
      return reply.code(401).send({ error: "unauthorized" });
    }
    const body = (req.body ?? {}) as ChatBody;
    const messages = body.messages ?? [];
    const userMsgs = messages.filter((m) => m.role === "user");
    const text = textOf(userMsgs.at(-1)).trim();
    const canEnd = !!body.tools?.some((t) => t.function?.name === "end_call");

    // The browser call can pass { caller, known } (web SDK customLlmExtraBody). ElevenLabs may forward it
    // nested or merged into the top level, so look in all three places.
    const extra = { ...(body as Record<string, unknown>), ...body.custom_llm_extra_body, ...body.elevenlabs_extra_body };
    const caller = typeof extra.caller === "string" && /^\+\d{10,15}$/.test(extra.caller) ? extra.caller : undefined;
    const explicitId = [extra.session, extra.conversation_id, extra.conversationId, extra.UUID, body.user_id].find((v) => typeof v === "string") as string | undefined;
    const key = explicitId ? `id:${explicitId}` : `first:${textOf(userMsgs[0]).trim().toLowerCase()}`;

    let call = calls.get(key);
    // Fewer caller lines than we've seen means a new conversation that happens to share the key
    // (same opening line on a rehearsal): start fresh instead of replaying the old call.
    if (call && userMsgs.length < call.userTurns) call = undefined;
    if (!call) {
      // known: the browser placed the call as a known scam number. That session already speaks in
      // Maria's voice from its first "Hello?", so there's no assistant greeting to add.
      const known = !!caller && extra.known === true;
      call = { from: caller ?? `voice:${explicitId ?? randomBytes(4).toString("hex")}`, userTurns: 0, lastReply: "", ended: false, persona: false, known };
      calls.set(key, call);
      req.log.info(`[voice] new call${caller ? ` as ${caller.slice(0, -4)}****${known ? " (known scam number)" : ""}` : ""}`);
      if (calls.size > MAX_CALLS) calls.delete(calls.keys().next().value as string);
    }

    const streaming = body.stream !== false;
    const id = `chatcmpl-${randomBytes(6).toString("hex")}`;
    const created = Math.floor(Date.now() / 1000);
    const model = body.model ?? "ploy";

    // Streaming: open the SSE response first and send keep-alive comments while the core works,
    // so a slow LLM turn doesn't look like a dead connection.
    let ping: ReturnType<typeof setInterval> | undefined;
    if (streaming) {
      reply.hijack();
      reply.raw.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      reply.raw.write(": ploy\n\n");
      ping = setInterval(() => reply.raw.write(": keep-alive\n\n"), 1000);
    }

    let spoken = call.lastReply;
    let hangUp = call.ended;
    try {
      // Only a new caller line goes to the core; a retry of the same request replays the last answer.
      if (text && userMsgs.length > call.userTurns && !call.ended) {
        // New call: the agent's configured first message (spoken by ElevenLabs, never generated here)
        // goes in as the first assistant turn, so the transcript is complete and screening won't re-introduce.
        const greeting = call.userTurns === 0 && !call.known ? textOf(messages.find((m) => m.role === "assistant")).trim() : "";
        if (greeting && messages.findIndex((m) => m.role === "assistant") < messages.findIndex((m) => m.role === "user")) {
          call.callId = (await deps.addGreeting("voice", call.from, greeting, call.callId)).callId;
        }
        call.userTurns = userMsgs.length;
        const res = await deps.handleTurn("voice", call.from, text, call.callId);
        call.callId = res.callId;
        // The handoff is the only turn with two replies: the assistant's line, then Maria picking up.
        // From then on every reply is Maria (bait mode is one-way).
        let parts: string[];
        if (res.replies.length >= 2 && !call.persona) {
          call.persona = true;
          parts = [res.replies[0], ...res.replies.slice(1).map(asPersona)];
        } else {
          parts = call.persona ? res.replies.map(asPersona) : res.replies;
        }
        spoken = parts.join(HANDOFF_PAUSE);
        call.lastReply = spoken;
        if (res.ended) call.ended = hangUp = true;
        req.log.info(`[voice] turn ${call.userTurns} on ${call.from} -> ${res.replies.length} replies${res.ended ? " (call ended)" : ""}`);
      }
    } catch (error) {
      req.log.error(`[voice] handleTurn failed: ${(error as Error).message}`);
      spoken = "Sorry, could you say that again?";
    } finally {
      if (ping) clearInterval(ping);
    }

    const endTool = hangUp && canEnd;
    const endArgs = JSON.stringify({ reason: "Ploy ended the call", ...(spoken ? { message: spoken } : {}) });

    if (!streaming) {
      return reply.send({
        id,
        object: "chat.completion",
        created,
        model,
        choices: [
          {
            index: 0,
            message: endTool
              ? { role: "assistant", content: null, tool_calls: [{ id: `call_${id}`, type: "function", function: { name: "end_call", arguments: endArgs } }] }
              : { role: "assistant", content: spoken },
            finish_reason: endTool ? "tool_calls" : "stop",
          },
        ],
      });
    }

    const out = reply.raw;
    const chunk = (delta: object, finish: string | null) =>
      out.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created, model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
    if (endTool) {
      // The farewell goes in end_call's message so it is spoken before hanging up.
      chunk({ role: "assistant", tool_calls: [{ index: 0, id: `call_${id}`, type: "function", function: { name: "end_call", arguments: endArgs } }] }, null);
      chunk({}, "tool_calls");
    } else {
      chunk({ role: "assistant", content: spoken }, null);
      chunk({}, "stop");
    }
    out.end("data: [DONE]\n\n");
  }

  for (const path of ["/voice/v1/chat/completions", "/voice/chat/completions"]) app.post(path, completions);

  // Browser call ("Call Maria's line" on the dashboard): tells the web SDK how to start a session.
  // With ELEVENLABS_API_KEY set, returns a signed URL (works for private agents, key never reaches the
  // browser); otherwise returns the agent id (the agent must be public).
  app.get("/voice/session", async (req, reply) => {
    const agentId = process.env.ELEVENLABS_AGENT_ID;
    if (!agentId) return reply.code(404).send({ error: "Set ELEVENLABS_AGENT_ID in .env to enable browser calls" });
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (apiKey) {
      try {
        const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`, {
          headers: { "xi-api-key": apiKey },
        });
        if (res.ok) {
          const body = (await res.json()) as { signed_url?: string };
          if (body.signed_url) return { signedUrl: body.signed_url, knownScamCaller: KNOWN_SCAM_CALLER, mariaVoiceId: MARIA_VOICE_ID };
        }
        req.log.warn(`[voice] signed URL request failed (${res.status}); falling back to the public agent id`);
      } catch (error) {
        req.log.warn(`[voice] signed URL request failed: ${(error as Error).message}`);
      }
    }
    return { agentId, knownScamCaller: KNOWN_SCAM_CALLER, mariaVoiceId: MARIA_VOICE_ID };
  });

  // Optional: point an ElevenLabs post-call webhook (or anything) here to end the call when the phone hangs up.
  // Without it, the dashboard's End call button or the 5-minute idle timer ends the call.
  app.post("/voice/hangup", async (req, reply) => {
    if (deps.secret && req.headers.authorization !== `Bearer ${deps.secret}`) return reply.code(401).send({ error: "unauthorized" });
    const ids = new Set([...calls.values()].filter((c) => c.callId && !c.ended).map((c) => c.callId!));
    for (const c of calls.values()) c.ended = true;
    await Promise.all([...ids].map((cid) => deps.endCall(cid, "voice_hangup")));
    req.log.info(`[voice] hangup: ended ${ids.size} call(s)`);
    return { ok: true, ended: ids.size };
  });
}
