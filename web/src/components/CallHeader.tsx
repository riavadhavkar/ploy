import { useEffect, useState } from "react";
import type { Call } from "@ploy/shared";
import { api } from "../api";
import { channelLabel, formatFrom, mmss, modeLabel } from "../format";
import { Chip } from "./ui";
import { CallControls, useVoice } from "./VoiceCallButton";

function useNow(live: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [live]);
  return now;
}

export function CallHeader({ call }: { call: Call }) {
  const live = !call.endedAt;
  const now = useNow(live);
  const end = call.endedAt ? Date.parse(call.endedAt) : now;
  const voice = useVoice();
  const onVoice = !!voice && voice.status !== "idle";
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string>();

  const endCall = async () => {
    setEnding(true);
    setError(undefined);
    try {
      await api.endCall(call.id); // the call:ended event updates the UI
    } catch (e) {
      // 404: the call is gone, e.g. the demo was reset while it was open.
      setError(/\b404\b/.test(String(e)) ? "This call no longer exists (the demo was reset). Start a new call." : String(e));
    } finally {
      setEnding(false);
    }
  };

  return (
    <div className="border-b border-neutral-200 px-6 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div>
          <h2 className="text-2xl font-semibold">{call.contactName ?? formatFrom(call.from)}</h2>
          <div className="text-sm text-neutral-500">
            {channelLabel[call.channel]} call · {live ? "live now" : "ended"} · <span className="tabular-nums">{mmss((end - Date.parse(call.startedAt)) / 1000)}</span>
          </div>
        </div>
        <Chip tone={call.mode === "bait" ? "persona" : "plain"}>{modeLabel[call.mode]}</Chip>
        <div className="ml-auto flex items-center gap-3">
          {/* A browser voice call is hung up from its own controls; a live text call has End call. */}
          {live && !onVoice ? (
            <button onClick={endCall} disabled={ending} className="rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-60">
              {ending ? "Ending…" : "End call"}
            </button>
          ) : (
            <CallControls />
          )}
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {voice?.error && <p className="mt-2 text-sm text-red-700">{voice.error}</p>}
    </div>
  );
}
