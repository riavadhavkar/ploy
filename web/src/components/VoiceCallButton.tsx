// "Call Maria's line": a browser voice call to the ElevenLabs agent, whose Custom LLM is Ploy's
// /voice/v1 route. Every spoken line goes through the same core as texts and shows up live here.
// The session lives in a provider so the call controls can move (idle screen -> call header) without
// unmounting the session.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Conversation } from "@elevenlabs/client";
import { api } from "../api";
import { useStore } from "../store";
import { IconPhone, IconPhoneOff } from "./icons";

type Session = Awaited<ReturnType<typeof Conversation.startSession>>;
type Status = "idle" | "starting" | "live" | "ending";
type SessionInfo = { signedUrl?: string; agentId?: string; knownScamCaller?: string; mariaVoiceId?: string; error?: string };
// "new": an unknown caller, screened by the assistant (demo cases 1 and 2).
// "known": the call comes from a number already flagged in the database, so Maria answers (case 3).
export type CallAs = "new" | "known";

type Voice = {
  status: Status;
  speaking: boolean;
  error?: string;
  callAs: CallAs;
  setCallAs: (v: CallAs) => void;
  start: () => Promise<void>;
  hangUp: () => Promise<void>;
};

const Ctx = createContext<Voice | null>(null);
export const useVoice = () => useContext(Ctx);

export function VoiceProvider({ children }: { children: ReactNode }) {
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

  return <Ctx.Provider value={{ status, speaking, error, callAs, setCallAs, start, hangUp }}>{children}</Ctx.Provider>;
}

const CallerChoice = ({ v }: { v: Voice }) => (
  <div className="inline-flex rounded-full border border-neutral-300 bg-white p-1 text-sm" role="radiogroup" aria-label="Call from">
    {(
      [
        ["new", "New number"],
        ["known", "Known scam number"],
      ] as const
    ).map(([value, label]) => (
      <button
        key={value}
        role="radio"
        aria-checked={v.callAs === value}
        onClick={() => v.setCallAs(value)}
        className={`rounded-full px-3 py-1 font-medium ${v.callAs === value ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"}`}
      >
        {label}
      </button>
    ))}
  </div>
);

/** Big centred phone button for the idle screen. */
export function StartCallHero() {
  const v = useVoice();
  if (!v) return null;
  const busy = v.status !== "idle";
  return (
    <div className="flex flex-col items-center gap-4">
      <button
        onClick={v.start}
        disabled={busy}
        aria-label="Call Maria's line"
        className="flex h-28 w-28 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition hover:scale-105 hover:bg-emerald-700 disabled:animate-pulse disabled:opacity-70"
      >
        <IconPhone size={48} />
      </button>
      <div className="text-xl font-semibold">{v.status === "starting" ? "Calling…" : "Call Maria's line"}</div>
      {v.status === "idle" && <CallerChoice v={v} />}
      {v.error && <p className="max-w-md text-center text-sm text-red-700">{v.error}</p>}
    </div>
  );
}

/** Compact call controls for the call header: live status + hang up, or a phone button for a new call. */
export function CallControls() {
  const v = useVoice();
  if (!v) return null;
  if (v.status === "live" || v.status === "ending")
    return (
      <span className="flex items-center gap-3">
        <span className="flex items-center gap-1.5 text-sm font-medium text-red-700">
          <span className={`inline-block h-2.5 w-2.5 rounded-full bg-red-600 ${v.speaking ? "animate-pulse" : ""}`} />
          {v.speaking ? "ploy speaking" : "On call"}
        </span>
        <button
          onClick={v.hangUp}
          disabled={v.status === "ending"}
          aria-label="Hang up"
          title="Hang up"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
        >
          <IconPhoneOff size={22} />
        </button>
      </span>
    );
  return (
    <span className="flex items-center gap-2">
      {v.status === "idle" && <CallerChoice v={v} />}
      <button
        onClick={v.start}
        disabled={v.status !== "idle"}
        aria-label="Call Maria's line"
        title="Call Maria's line"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:animate-pulse disabled:opacity-70"
      >
        <IconPhone size={22} />
      </button>
    </span>
  );
}
