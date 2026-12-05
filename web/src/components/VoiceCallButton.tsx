// The green phone button: a browser voice call to the ElevenLabs agent, whose Custom LLM is Ploy's
// /voice/v1 route. Every spoken line goes through the same core as texts and shows up live here.
// The session lives in a provider so the call controls can move (idle screen -> call header) without
// unmounting the session.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Conversation } from "@elevenlabs/client";
import { api } from "../api";
import { normalizePhone } from "@ploy/shared";
import { useStore } from "../store";
import { IconPhone, IconPhoneOff } from "./icons";

type Session = Awaited<ReturnType<typeof Conversation.startSession>>;
type Status = "idle" | "starting" | "live" | "ending";
type SessionInfo = { signedUrl?: string; agentId?: string; knownScamCaller?: string; mariaVoiceId?: string; error?: string };

/** "(718) 555-0142" -> "+17185550142"; undefined if it isn't a full phone number. */
export function toE164(raw: string): string | undefined {
  if (!raw.trim()) return undefined;
  const n = normalizePhone(raw);
  return /^\+\d{11,15}$/.test(n) ? n : undefined;
}

type Voice = {
  status: Status;
  speaking: boolean;
  error?: string;
  number: string;
  setNumber: (v: string) => void;
  start: () => Promise<void>;
  hangUp: () => Promise<void>;
};

// Browsers (Safari especially) only let a page start sound directly from a click. The SDK builds its
// audio output after our awaits (mic permission, session fetch), by which time the click may no longer
// count, so Maria's replies arrive but play silently. Playing a silent sound synchronously in the click
// unlocks audio for the page.
const SILENT_WAV =
  "data:audio/wav;base64,UklGRmQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";
function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
    void ctx.resume().catch(() => undefined);
    setTimeout(() => void ctx.close().catch(() => undefined), 1500);
  } catch {
    // no Web Audio: nothing to unlock
  }
  try {
    void new Audio(SILENT_WAV).play().catch(() => undefined);
  } catch {
    // ignore
  }
}

const Ctx = createContext<Voice | null>(null);
export const useVoice = () => useContext(Ctx);

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const [status, setStatus] = useState<Status>("idle");
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string>();
  // The caller's number, typed in for the demo. Empty means an unknown caller with no number.
  const [number, setNumber] = useState("");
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
    if (number.trim() && !toE164(number)) return setError("Enter a full phone number, like (718) 555-0142.");
    unlockAudio(); // must run before the first await, while the click still counts
    setStatus("starting");
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const res = await fetch("/voice/session");
      const cfg = (await res.json()) as SessionInfo;
      if (!res.ok) throw new Error(cfg.error ?? `voice session failed (${res.status})`);
      const caller = toE164(number);
      // Same rule as the server: a number is known when an earlier call from it ended in bait mode.
      const known = !!caller && bundles.current.some((b) => b.call.from === caller && !!b.call.endedAt && b.call.mode === "bait");
      // Sent to Ploy's server with every turn: a fresh session id, plus the caller's number.
      const extra = { session: crypto.randomUUID(), ...(caller ? { caller, known } : {}) };
      // The agent has no opening line: it waits for the caller to speak, and every reply (assistant or
      // Maria) comes from Ploy's server, so it all lands in the transcript. A known scam number skips the
      // assistant, so that session speaks in Maria's voice from the first reply.
      const overrides = known && cfg.mariaVoiceId ? { tts: { voiceId: cfg.mariaVoiceId } } : undefined;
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

  return <Ctx.Provider value={{ status, speaking, error, number, setNumber, start, hangUp }}>{children}</Ctx.Provider>;
}

const NumberField = ({ v, big = false }: { v: Voice; big?: boolean }) => {
  const bad = !!v.number.trim() && !toE164(v.number);
  return (
    <input
      type="tel"
      value={v.number}
      onChange={(e) => v.setNumber(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && !bad && v.status === "idle" && void v.start()}
      placeholder="Caller's number"
      aria-label="Caller's number"
      aria-invalid={bad}
      className={`rounded-full border bg-white text-center tabular-nums outline-none focus:border-neutral-900 ${bad ? "border-red-500" : "border-neutral-300"} ${
        big ? "w-64 px-4 py-2.5 text-xl" : "w-48 px-3 py-2 text-base"
      }`}
    />
  );
};

/** Big centred phone button for the idle screen. */
export function StartCallHero() {
  const v = useVoice();
  if (!v) return null;
  const busy = v.status !== "idle";
  return (
    <div className="flex flex-col items-center gap-5">
      {v.status === "idle" && <NumberField v={v} big />}
      <button
        onClick={v.start}
        disabled={busy || (!!v.number.trim() && !toE164(v.number))}
        aria-label="Call Maria's line"
        className="flex h-28 w-28 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition hover:scale-105 hover:bg-emerald-700 disabled:animate-pulse disabled:opacity-70"
      >
        <IconPhone size={48} />
      </button>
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
      {v.status === "idle" && <NumberField v={v} />}
      <button
        onClick={v.start}
        disabled={v.status !== "idle" || (!!v.number.trim() && !toE164(v.number))}
        aria-label="Call Maria's line"
        title="Call Maria's line"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:animate-pulse disabled:opacity-70"
      >
        <IconPhone size={22} />
      </button>
    </span>
  );
}
