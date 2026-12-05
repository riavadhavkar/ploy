import { useEffect, useRef, useState } from "react";
import { SCAM_THRESHOLD } from "../format";
import type { Call } from "../types";

function useCountUp(target: number, durationMs = 900) {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);
  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = Math.round(from + (target - from) * eased);
      setValue(next);
      fromRef.current = next;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return value;
}

export function ScamMeter({ call }: { call: Call }) {
  const shown = useCountUp(call.analysis?.scamScore ?? 0);
  if (call.mode === "trusted" || !call.analysis) {
    return (
      <section aria-labelledby="meter-title" className="rounded-2xl border border-line bg-surface px-5 py-4">
        <h2 id="meter-title" className="text-sm font-semibold tracking-wide text-muted uppercase">
          Scam score
        </h2>
        <p className="mt-2 text-[17px] leading-relaxed">Saved contact. No screening, no score.</p>
      </section>
    );
  }

  const score = call.analysis.scamScore;
  const over = shown >= SCAM_THRESHOLD;
  const peak = !call.endedAt ? undefined : call.maxScore;

  return (
    <section
      aria-labelledby="meter-title"
      className={`flex flex-col gap-3 rounded-2xl border px-5 py-4 transition-colors duration-500 ${over ? "border-scam/50 bg-scam/[0.07]" : "border-line bg-surface"}`}
    >
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col">
          <h2 id="meter-title" className={`text-sm font-semibold tracking-wide uppercase ${over ? "text-scam" : "text-muted"}`}>
            Scam score
          </h2>
          <p className="flex items-baseline gap-1.5">
            <span
              className={`font-mono text-6xl font-semibold tracking-tighter tabular-nums transition-colors ${over ? "text-scam" : "text-fg"}`}
              aria-label={`${score} out of 100`}
            >
              {shown}
            </span>
            <span className="font-mono text-lg text-muted">/100</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-0.5 pb-2 text-right">
          <span className="text-sm text-muted">Scam type</span>
          <span className="text-lg leading-tight font-semibold text-balance">{call.analysis.scamType}</span>
        </div>
      </div>

      <div className="relative pt-1 pb-6" aria-hidden="true">
        <div className="h-3 overflow-hidden rounded-full bg-ink ring-1 ring-line">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-[900ms] ease-out ${over ? "bg-scam" : "bg-fg/70"}`}
            style={{ width: `${Math.max(2, score)}%` }}
          />
        </div>
        <span className="absolute top-0 h-5 w-0.5 -translate-x-1/2 bg-fg" style={{ left: `${SCAM_THRESHOLD}%` }} />
        <span className="absolute bottom-0 font-mono text-sm whitespace-nowrap text-muted" style={{ right: `${100 - SCAM_THRESHOLD}%` }}>
          put through at {SCAM_THRESHOLD}
        </span>
      </div>

      {call.analysis.reasons.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Reasons">
          {call.analysis.reasons.map((reason) => (
            <li key={reason} className="flex animate-rise items-start gap-2.5 text-[15px] leading-snug">
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${score >= SCAM_THRESHOLD ? "bg-scam" : "bg-muted"}`} aria-hidden="true" />
              {reason}
            </li>
          ))}
        </ul>
      )}
      {peak !== undefined && peak !== score && <p className="text-sm text-muted">Peak during call: {peak}</p>}
    </section>
  );
}
