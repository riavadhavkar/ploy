import { useEffect, useState } from "react";
import { api } from "../api";
import { channelLabel, formatFrom, mmss, modeLabel } from "../format";
import { Chip } from "./ui";
import type { Call } from "@ploy/shared";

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
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string>();

  const endCall = async () => {
    setEnding(true);
    setError(undefined);
    try {
      await api.endCall(call.id); // the call:ended event updates the UI
    } catch (e) {
      setError(String(e));
    } finally {
      setEnding(false);
    }
  };

  return (
    <div className="border-b border-neutral-200 px-6 py-4">
      <div className="flex items-center gap-4">
        <div>
          <h2 className="text-2xl font-semibold">{call.contactName ?? formatFrom(call.from)}</h2>
          <div className="text-sm text-neutral-500">
            {channelLabel[call.channel]} call · {live ? "live now" : "ended"}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-lg text-neutral-600 tabular-nums">{mmss((end - Date.parse(call.startedAt)) / 1000)}</span>
          <Chip tone={call.mode === "bait" ? "persona" : "plain"}>{modeLabel[call.mode]}</Chip>
          {live ? (
            <button onClick={endCall} disabled={ending} className="rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-60">
              {ending ? "Ending…" : "End call"}
            </button>
          ) : null}
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
