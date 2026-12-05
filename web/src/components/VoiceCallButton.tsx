// "Call Maria's line": a browser voice call to the ElevenLabs agent, whose Custom LLM is Ploy's
// /voice/v1 route. Every spoken line goes through the same core as texts and shows up live here.
import { useEffect, useRef, useState } from "react";
import { Conversation } from "@elevenlabs/client";
import { api } from "../api";
import { useStore } from "../store";

type Session = Awaited<ReturnType<typeof Conversation.startSession>>;
type Status = "idle" | "starting" | "live" | "ending";
type SessionInfo = { signedUrl?: string; agentId?: string; knownScamCaller?: string; mariaVoiceId?: string; error?: string };
// "new": an unknown caller, screened by the assistant (demo cases 1 and 2).
// "known": the call comes from a number already flagged in the database, so Maria answers (case 3).
type CallAs = "new" | "known";

export function VoiceCallButton() {
  const { state } = useStore();
  const [status, setStatus] = useState<Status>("idle");
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string>();
  const [callAs, setCallAs] = useState<CallAs>("new");
  const session = useRef<Session | null>(null);
  const bundles = useRef(state.bundles);
  bundles.current = state.bundles;

  // When the browser call ends, end the open voice call(s) through the normal End call API.
  const endOpenVoiceCalls = async () => {
    const open = bundles.current.filter((b) => b.call.channel === "voice" && !b.call.endedAt);
    await Promise.all(open.map((b) => api.endCall(b.call.id).catch(() => undefined)));
  };

  useEffect(() => () => void session.current?.endSession(), []);

  const start = async () => {
    setError(undefined);
    setStatus("starting");
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const res = await fetch("/voice/session");
      const cfg = (await res.json()) as SessionInfo;
      if (!res.ok) throw new Error(cfg.error ?? `voice session failed (${res.status})`);
      const known = callAs === "known" && !!cfg.knownScamCaller;
      // Sent to Ploy's server with every turn: a fresh session id, plus the caller number when known.
      const extra = { session: crypto.randomUUID(), ...(known ? { caller: cfg.knownScamCaller, known: true } : {}) };
      // A known scam number skips the assistant: Maria picks up herself, in her own voice.
      const overrides = known
        ? { agent: { firstMessage: "Hello?" }, ...(cfg.mariaVoiceId ? { tts: { voiceId: cfg.mariaVoiceId } } : {}) }
        : undefined;
      const callbacks = {
        onConnect: () => setStatus("live"),
        onDisconnect: () => {
          session.current = null;
          setStatus("idle");
          setSpeaking(false);
          void endOpenVoiceCalls();
        },
        onError: (message: string) => setError(message),
        onModeChange: ({ mode }: { mode: string }) => setSpeaking(mode === "speaking"),
      };
      session.current = cfg.signedUrl
        ? await Conversation.startSession({ signedUrl: cfg.signedUrl, connectionType: "websocket", customLlmExtraBody: extra, overrides, ...callbacks })
        : await Conversation.startSession({ agentId: cfg.agentId!, customLlmExtraBody: extra, overrides, ...callbacks });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("idle");
    }
  };

  const hangUp = async () => {
    setStatus("ending");
    await session.current?.endSession();
  };

  return (
    <span className="flex items-center gap-2 text-sm">
      {status === "idle" && (
        <select
          value={callAs}
          onChange={(e) => setCallAs(e.target.value as CallAs)}
          aria-label="Call from"
          className="rounded-md border border-neutral-300 px-2 py-1.5"
        >
          <option value="new">From a new number</option>
          <option value="known">From a known scam number</option>
        </select>
      )}
      {status === "idle" && (
        <button onClick={start} className="rounded-md border-2 border-neutral-900 px-3 py-1.5 font-semibold hover:bg-neutral-50">
          Call Maria's line
        </button>
      )}
      {status === "starting" && <span className="text-neutral-600">Calling…</span>}
      {(status === "live" || status === "ending") && (
        <>
          <span className="flex items-center gap-1.5 font-medium text-red-700">
            <span className={`inline-block h-2.5 w-2.5 rounded-full bg-red-700 ${speaking ? "animate-pulse" : ""}`} />
            {speaking ? "Ploy speaking" : "On call"}
          </span>
          <button onClick={hangUp} disabled={status === "ending"} className="rounded-md bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800 disabled:opacity-60">
            Hang up
          </button>
        </>
      )}
      {error && <span className="max-w-xs truncate text-red-700" title={error}>{error}</span>}
    </span>
  );
}
