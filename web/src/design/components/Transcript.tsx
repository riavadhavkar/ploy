import { Fragment, useEffect, useRef } from "react";
import { formatClock, secondsSince, SPEAKER_LABEL } from "../format";
import type { Call, LiveCaption, Speaker } from "../types";
import { IconArrowRight } from "./icons";

const LINE_STYLE: Record<Speaker, { label: string; bubble: string }> = {
  caller: { label: "text-muted", bubble: "text-fg" },
  assistant: { label: "text-fg", bubble: "rounded-xl border border-line bg-raised px-3.5 py-2.5 text-fg" },
  persona: { label: "text-bait", bubble: "rounded-xl bg-bait/12 px-3.5 py-2.5 text-fg ring-1 ring-inset ring-bait/35" },
};

function Line({ speaker, text, time, caption }: { speaker: Speaker; text: string; time: string; caption?: boolean }) {
  const style = LINE_STYLE[speaker];
  return (
    <li className="flex animate-rise flex-col gap-1.5">
      <span className="flex items-baseline gap-2 text-sm font-semibold">
        <span className={style.label}>{SPEAKER_LABEL[speaker]}</span>
        <span className="font-mono font-normal text-muted">{time}</span>
      </span>
      <p className={`text-[17px] leading-relaxed text-pretty ${style.bubble}`}>
        {text}
        {caption && <span className="ml-0.5 inline-block h-5 w-[3px] translate-y-1 animate-blink bg-bait" aria-hidden="true" />}
      </p>
    </li>
  );
}

export function Transcript({ call, liveCaption }: { call: Call; liveCaption?: LiveCaption }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const handoffIndex = call.transcript.findIndex((t) => t.speaker === "persona");
  const lineCount = call.transcript.length;
  const captionLength = liveCaption?.text.length ?? 0;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lineCount, captionLength]);

  return (
    <section aria-labelledby="transcript-title" className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface">
      <header className="flex items-center justify-between px-5 pt-4 pb-3">
        <h2 id="transcript-title" className="text-base font-semibold">
          Call transcript
        </h2>
        <span className="text-sm text-muted">{call.endedAt ? "Call ended" : "Live captions"}</span>
      </header>
      <div ref={scrollRef} className="ploy-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        {call.transcript.length === 0 && !liveCaption ? (
          <p className="text-[15px] leading-relaxed text-muted">
            {call.mode === "trusted" ? "Saved contact. Passed straight to Maria, Ploy did not listen in." : "Waiting for the caller to speak."}
          </p>
        ) : (
          <ol className="flex flex-col gap-4" aria-live="polite">
            {call.transcript.map((turn, i) => (
              <Fragment key={`${turn.at}-${i}`}>
                {i === handoffIndex && (
                  <li className="flex animate-rise items-center gap-3 rounded-xl bg-bait px-4 py-3 text-ink" role="separator" aria-label="Put through to Ploy as Maria">
                    <IconArrowRight size={20} />
                    <span className="text-base font-bold">Put through to Ploy as Maria</span>
                    <span className="ml-auto font-mono text-sm">{formatClock(secondsSince(call.startedAt, turn.at))}</span>
                  </li>
                )}
                <Line speaker={turn.speaker} text={turn.text} time={formatClock(secondsSince(call.startedAt, turn.at))} />
              </Fragment>
            ))}
            {liveCaption && (
              <Line speaker={liveCaption.speaker} text={liveCaption.text} time="now" caption />
            )}
            {call.endedAt && (
              <li className="flex items-center gap-3 text-sm font-medium text-muted" role="separator">
                <span className="h-px flex-1 bg-line" />
                Call ended · {formatClock(secondsSince(call.startedAt, call.endedAt))}
                <span className="h-px flex-1 bg-line" />
              </li>
            )}
          </ol>
        )}
      </div>
    </section>
  );
}
