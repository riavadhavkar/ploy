import type { Call } from "@ploy/shared";
import { scamTypeLabel } from "../format";
import { Label } from "./ui";

export function ScamMeter({ call }: { call: Call }) {
  if (call.mode === "trusted") {
    return (
      <div>
        <Label>Scam score</Label>
        <p className="mt-2 text-lg">Saved contact. Passed straight through; no screening and no AI.</p>
      </div>
    );
  }
  const score = Math.round(call.maxScore * 100);
  const scam = call.maxScore >= 0.8;
  const a = call.analysis;
  return (
    <div>
      <div className="flex items-end justify-between">
        <Label>Scam score</Label>
        <span className={`text-5xl font-bold tabular-nums ${scam ? "text-red-700" : "text-neutral-900"}`}>{a ? score : "–"}</span>
      </div>
      <div className="relative mt-2 h-4 rounded bg-neutral-200">
        <div className={`h-4 rounded transition-all duration-500 ${scam ? "bg-red-700" : "bg-neutral-500"}`} style={{ width: `${score}%` }} />
        <div className="absolute -top-1 h-6 w-0.5 bg-neutral-900" style={{ left: "80%" }} />
      </div>
      <div className="mt-1 text-right text-sm text-neutral-500">threshold 80</div>
      {a ? (
        <>
          <h3 className={`mt-2 text-xl font-bold ${scam ? "text-neutral-900" : "text-neutral-700"}`}>{scamTypeLabel[a.scamType]}</h3>
          <ul className="mt-1 list-disc pl-5 text-lg">
            {a.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-neutral-500">Not scored yet.</p>
      )}
    </div>
  );
}
