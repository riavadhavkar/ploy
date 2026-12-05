// Phase 2: Photon iMessage adapter (Photon 2.0 beta: @photon-ai/api + Socket.IO event stream).
//
// For each inbound iMessage from a person to our agent line, calls
// handleTurn("sms", sender, text) and sends each reply back into the same conversation,
// with the typing indicator on and a 2 to 4 second pacing delay before each reply.
//
// No public URL needed: events arrive over Photon's WebSocket stream.
// handleTurn is passed in (from adapters/index.ts) so this file never imports core/ or services/.
import { ApiError, Photon } from "@photon-ai/api";
import { io, type Socket } from "socket.io-client";

const API_VERSION = "2026-07-01";
const PACING_MIN_MS = 2000;
const PACING_MAX_MS = 4000;
const SEEN_LIMIT = 2000;

export type TurnResult = { callId: string; replies: string[]; ended: boolean };
export type HandleTurn = (channel: "sms", from: string, text: string) => Promise<TurnResult>;
export type Log = { info: (msg: string) => void; warn: (msg: string) => void; error: (msg: string) => void };

export type PhotonConfig = {
  projectId: string; // PHOTON_PROJECT_ID, pho_prj_...
  apiKey: string; // PHOTON_API_KEY, project key with project:read + project:write
  agentHandle: string; // PHOTON_AGENT_HANDLE, the line's number, e.g. +16289988199
  allowedSenders?: string[]; // PHOTON_ALLOWED_SENDERS (comma list); empty = anyone who can reach the line
};

/** Reads config from env. Returns undefined (adapter stays off) when a required var is missing. */
export function photonConfigFromEnv(env = process.env): PhotonConfig | undefined {
  const { PHOTON_PROJECT_ID, PHOTON_API_KEY, PHOTON_AGENT_HANDLE, PHOTON_ALLOWED_SENDERS } = env;
  if (!PHOTON_PROJECT_ID || !PHOTON_API_KEY || !PHOTON_AGENT_HANDLE) return undefined;
  return {
    projectId: PHOTON_PROJECT_ID,
    apiKey: PHOTON_API_KEY,
    agentHandle: PHOTON_AGENT_HANDLE,
    allowedSenders: PHOTON_ALLOWED_SENDERS?.split(",").map((s) => s.trim()).filter(Boolean),
  };
}

// Logs never contain keys, message text, or full phone numbers / emails.
const mask = (s?: string) => (s ? `…${s.slice(-4)}` : "unknown");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pacing = () => PACING_MIN_MS + Math.random() * (PACING_MAX_MS - PACING_MIN_MS);
const sameHandle = (a?: string, b?: string) => !!a && !!b && (a.includes("@") ? a.toLowerCase() === b.toLowerCase() : a === b);

export function startPhotonAdapter(cfg: PhotonConfig, handleTurn: HandleTurn, log: Log): { stop: () => void } {
  const photon = new Photon({ headers: { Authorization: `Bearer ${cfg.apiKey}`, "Photon-Version": API_VERSION } });

  // Duplicate protection: processed Photon message ids (bounded), plus an in-memory stream cursor
  // so a reconnect resumes after the last handled event. On a server restart the cursor starts at 0,
  // which means "live only": old rehearsal texts are never replayed into new calls.
  const seen = new Set<string>();
  let cursor = 0;
  let epoch = 0;
  let queue = Promise.resolve();

  const setTyping = (spaceId: string, senderId: string, typing: boolean) =>
    photon.projects
      .setSpaceTyping({ path: { id: cfg.projectId, spaceId }, body: { senderId, typing } })
      .catch(() => undefined); // best effort

  async function handleEvent(event: any) {
    if (event?.type !== "message.received") return;
    const m = event.data?.object;
    if (!m?.id || seen.has(m.id)) return;
    seen.add(m.id);
    if (seen.size > SEEN_LIMIT) seen.delete(seen.values().next().value as string);

    // Only a person's plain-text iMessage to our line in a 1:1 conversation.
    // sentBy.kind === "human" also drops the agent's own outbound messages.
    const ok =
      m.platform === "imessage" &&
      m.status === "received" &&
      m.sentBy?.kind === "human" &&
      m.receivedBy?.kind === "agent" &&
      m.sentBy.id !== m.receivedBy.id &&
      m.receivedBy.handle === cfg.agentHandle &&
      m.space?.kind === "direct" &&
      m.content?.type === "text" &&
      typeof m.content.text === "string" &&
      m.content.text.trim() !== "" &&
      (!cfg.allowedSenders?.length || cfg.allowedSenders.some((s) => sameHandle(s, m.sentBy.handle)));
    log.info(`[photon] message ${m.id} from ${mask(m.sentBy?.handle)} (${m.content?.type ?? "?"}) ${ok ? "-> handleTurn" : "-> skipped"}`);
    if (!ok) return;

    const spaceId: string = m.space.id;
    const agentId: string = m.receivedBy.id;
    await setTyping(spaceId, agentId, true);
    let result: TurnResult;
    try {
      result = await handleTurn("sms", m.sentBy.handle, m.content.text);
    } catch (error) {
      await setTyping(spaceId, agentId, false);
      throw error;
    }

    for (let i = 0; i < result.replies.length; i++) {
      await setTyping(spaceId, agentId, true);
      await sleep(pacing());
      try {
        await photon.projects.sendMessage({
          path: { id: cfg.projectId },
          headers: { "idempotency-key": `reply:${m.id}:${i}` },
          body: {
            spaceId,
            senderId: agentId,
            ...(i === 0 ? { parentMessageId: m.id } : {}),
            content: { type: "text", format: "plain", text: result.replies[i] },
          },
        } as any);
        log.info(`[photon] reply ${i + 1}/${result.replies.length} to ${m.id} accepted (call ${result.callId})`);
      } catch (error) {
        if (error instanceof ApiError) log.error(`[photon] reply to ${m.id} failed: ${error.status} (request ${error.requestId ?? "unknown"})`);
        else log.error(`[photon] reply to ${m.id} failed: ${(error as Error).message}`);
      }
    }
    await setTyping(spaceId, agentId, false);
  }

  const socket: Socket = io("https://api.photon.codes", {
    path: `/v1/projects/${cfg.projectId}/events/ws`,
    addTrailingSlash: false,
    transports: ["websocket"],
    extraHeaders: { Authorization: `Bearer ${cfg.apiKey}` },
    autoConnect: false,
  });

  socket.on("connect", () => {
    socket.timeout(10_000).emit("subscribe", { startSeq: cursor, apiVersion: API_VERSION }, (err: unknown, res: any) => {
      if (err) {
        log.warn("[photon] subscribe timed out; reconnecting");
        socket.io.engine.close();
        return;
      }
      if (!res?.ok) return log.error(`[photon] subscribe failed: ${res?.error?.code ?? "unknown"}`);
      if (res.apiVersion && res.apiVersion !== API_VERSION) return log.error(`[photon] unexpected apiVersion ${res.apiVersion}`);
      log.info(`[photon] listening on ${mask(cfg.agentHandle)} (startSeq ${cursor})`);
    });
  });
  socket.on("disconnect", (reason) => {
    epoch++;
    log.warn(`[photon] disconnected (${reason}); reconnecting`);
  });
  socket.on("delivery", (event: unknown, meta: { seq: number }) => {
    const seq = meta?.seq;
    const generation = epoch;
    // One at a time, in order. The cursor advances only after an event is handled.
    queue = queue
      .then(async () => {
        if (generation !== epoch || seq <= cursor) return;
        await handleEvent(event);
        cursor = seq;
      })
      .catch((error) => {
        // Don't block the stream on one bad message: log, move past it.
        log.error(`[photon] event ${seq} failed: ${(error as Error).message}`);
        if (typeof seq === "number" && seq > cursor) cursor = seq;
      });
  });
  socket.on("delivery_error", (e: any) => log.error(`[photon] delivery_error ${e?.code ?? ""}`));
  socket.on("connect_error", (e) => log.error(`[photon] connect_error ${e.message}`));
  socket.connect();

  return {
    stop: () => {
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}
