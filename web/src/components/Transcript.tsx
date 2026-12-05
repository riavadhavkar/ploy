import { Fragment, useEffect, useRef } from "react";
import type { Call, Speaker } from "../fakeTypes";

const speakerLabel: Record<Speaker, string> = { caller: "Caller", assistant: "Assistant", persona: "Ploy as Maria" };
const bubble: Record<Speaker, string> = {
  caller: "bg-neutral-100 border border-neutral-200 text-neutral-900",
  assistant: "bg-blue-50 border border-blue-100 text-neutral-900",
  persona: "bg-slate-800 text-white",
};

export function Transcript({ call, typing }: { call: Call; typing: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [call.transcript.length, typing, call.endedAt]);
  const handoffAt = call.transcript.findIndex((t) => t.speaker === "persona");

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
      <div className="text-neutral-500 mb-2">Call transcript</div>
      {call.transcript.length === 0 && <p className="text-neutral-500">Incoming call…</p>}
      {call.transcript.map((t, i) => {
        const right = t.speaker !== "caller";
        return (
          <Fragment key={`${t.at}-${i}`}>
            {i === handoffAt && (
              <div className="my-4 border-t border-neutral-300 pt-2 text-center text-sm font-semibold text-neutral-600">Put through to Ploy as Maria</div>
            )}
            <div className={`mb-3 flex flex-col ${right ? "items-end" : "items-start"}`}>
              <div className="mb-1 text-sm font-semibold text-neutral-600">{speakerLabel[t.speaker]}</div>
              <div className={`max-w-[75%] rounded-lg px-4 py-3 text-lg leading-snug ${bubble[t.speaker]}`}>{t.text}</div>
            </div>
          </Fragment>
        );
      })}
      {typing && !call.endedAt && (
        <div className="mb-3 flex flex-col items-end">
          <div className="mb-1 text-sm font-semibold text-neutral-600">{call.mode === "bait" ? "Ploy as Maria" : "Assistant"}</div>
          <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3 text-neutral-500">typing…</div>
        </div>
      )}
      {call.endedAt && <div className="my-4 border-t border-neutral-300 pt-2 text-center text-sm font-semibold text-neutral-600">Call ended</div>}
      <div ref={end} />
    </div>
  );
}
