import type { Call } from "@ploy/shared";
import { scamTypeLabel } from "../format";
import { Label } from "./ui";

// Ploy hands the call to "Maria" at 80. Below 50 reads as safe, 50 to 79 as suspicious.
function verdict(score: number) {
  if (score >= 80) return { word: "Scam", text: "text-red-700", bar: "bg-red-600", badge: "bg-red-600 text-white" };
  if (score >= 50) return { word: "Suspicious", text: "text-amber-700", bar: "bg-amber-500", badge: "bg-amber-100 text-amber-900" };
  return { word: "Looks safe", text: "text-emerald-700", bar: "bg-emerald-600", badge: "bg-emerald-100 text-emerald-900" };
}

export function ScamMeter({ call }: { call: Call }) {
  if (call.mode === "trusted") {
    return (
      <div>
        <Label>Scam check</Label>
        <p className="mt-2 text-lg">Saved contact, so the call went straight through. Nothing was screened or scored.</p>
      </div>
    );
  }
  const a = call.analysis;
  // A known scam number is a scam before anyone speaks: the score never shows below the 80 threshold.
  const known = call.knownScamNumber;
  const score = Math.round((known ? Math.max(call.maxScore, 0.8) : call.maxScore) * 100);
  const scored = !!a || known;
  const reasons = [...(known ? ["This number was caught in an earlier scam call"] : []), ...(a?.reasons ?? [])];
  const v = verdict(score);
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label>Scam check</Label>
        {scored && <span className={`rounded-full px-3 py-0.5 text-sm font-bold ${v.badge}`}>{v.word}</span>}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`text-5xl font-bold tabular-nums ${scored ? v.text : "text-neutral-400"}`}>{scored ? score : "–"}</span>
        <span className="text-neutral-500">/ 100 scam score</span>
      </div>
      <div className="relative mt-3">
        <div className="flex h-3 overflow-hidden rounded-full">
          <div className="w-1/2 bg-emerald-100" />
          <div className="w-[30%] bg-amber-100" />
          <div className="w-[20%] bg-red-100" />
        </div>
        <div className={`absolute top-0 h-3 rounded-full transition-all duration-500 ${v.bar}`} style={{ width: `${scored ? Math.max(score, 2) : 0}%` }} />
        <div className="absolute -top-1 h-5 w-0.5 bg-neutral-900" style={{ left: "80%" }} />
      </div>
      <div className="relative mt-1 h-4 text-xs text-neutral-500">
        <span className="absolute left-0">Safe</span>
        <span className="absolute left-1/2">Suspicious</span>
        <span className="absolute left-[80%]">Scam</span>
      </div>
      <div className="mt-1 text-xs text-neutral-500">At 80, ploy takes over as Maria.</div>
      {scored ? (
        <div className="mt-4">
          <div className="text-lg font-bold">
            {known && (!a || a.scamType === "none" || a.scamType === "unknown") ? "Known scam caller" : a && scamTypeLabel[a.scamType]}
          </div>
          {reasons.length > 0 && (
            <>
              <div className="mt-2 text-sm font-semibold text-neutral-500">Why ploy thinks so</div>
              <ul className="mt-1 flex flex-col gap-1">
                {reasons.map((r) => (
                  <li key={r} className="flex gap-2 text-base">
                    <span className={`mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full ${v.bar}`} />
                    {r}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
