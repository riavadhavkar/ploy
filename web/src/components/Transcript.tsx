import { Fragment, useEffect, useRef } from "react";
import type { Call, Speaker } from "@ploy/shared";
import { timeOfDay } from "../format";

// Each speaker has one colour everywhere: caller grey, Maria's assistant blue, Ploy as Maria purple.
export const speakerStyle: Record<Speaker, { name: string; initial: string; avatar: string; bubble: string }> = {
  caller: { name: "Caller", initial: "C", avatar: "bg-neutral-300 text-neutral-800", bubble: "bg-white border border-neutral-200 text-neutral-900" },
  assistant: { name: "Maria's assistant", initial: "A", avatar: "bg-sky-600 text-white", bubble: "bg-sky-50 border border-sky-200 text-sky-950" },
  persona: { name: "Ploy as Maria", initial: "M", avatar: "bg-violet-700 text-white", bubble: "bg-violet-700 text-white" },
};

const Divider = ({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "persona" }) => (
  <div className={`my-4 flex items-center gap-3 text-sm font-semibold ${tone === "persona" ? "text-violet-800" : "text-neutral-500"}`}>
    <span className="h-px flex-1 bg-current opacity-30" />
    {children}
    <span className="h-px flex-1 bg-current opacity-30" />
  </div>
);

export function Transcript({ call, typing }: { call: Call; typing: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [call.transcript.length, typing, call.endedAt]);
  const handoffAt = call.transcript.findIndex((t) => t.speaker === "persona");
  const typer: Speaker = call.mode === "bait" ? "persona" : "assistant";

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-neutral-50/60 px-6 py-4">
      <div className="mb-3 flex items-center justify-between text-sm text-neutral-500">
        <span className="font-semibold uppercase tracking-wide">Call transcript</span>
        <span className="flex items-center gap-3">
          {(["caller", "assistant", "persona"] as Speaker[]).map((s) => (
            <span key={s} className="flex items-center gap-1">
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${speakerStyle[s].avatar}`} />
              {speakerStyle[s].name}
            </span>
          ))}
        </span>
      </div>
      {call.transcript.length === 0 && <p className="text-lg text-neutral-500">Incoming call…</p>}
      {call.transcript.map((t, i) => {
        const st = speakerStyle[t.speaker];
        const right = t.speaker !== "caller";
        return (
          <Fragment key={`${t.at}-${i}`}>
            {i === handoffAt && (
              <Divider tone="persona">{call.knownScamNumber && handoffAt === 0 ? "Known scam number: Ploy answers as Maria" : "Scam suspected: put through to Ploy as Maria"}</Divider>
            )}
            <div className={`mb-3 flex items-end gap-2 ${right ? "flex-row-reverse" : ""}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${st.avatar}`} title={st.name}>
                {st.initial}
              </span>
              <div className={`flex max-w-[75%] flex-col ${right ? "items-end" : "items-start"}`}>
                <div className="mb-0.5 text-xs text-neutral-500">
                  <span className="font-semibold text-neutral-700">{st.name}</span> · {timeOfDay(t.at)}
                </div>
                <div className={`rounded-2xl px-4 py-2.5 text-lg leading-snug ${st.bubble}`}>{t.text}</div>
              </div>
            </div>
          </Fragment>
        );
      })}
      {typing && !call.endedAt && (
        <div className="mb-3 flex flex-row-reverse items-end gap-2">
          <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${speakerStyle[typer].avatar}`}>{speakerStyle[typer].initial}</span>
          <div className="rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-neutral-500">
            {speakerStyle[typer].name} is speaking<span className="animate-pulse">…</span>
          </div>
        </div>
      )}
      {call.endedAt && <Divider>Call ended</Divider>}
      <div ref={end} />
    </div>
  );
}
