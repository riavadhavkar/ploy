import type { Speaker } from "../types";

const BARS = Array.from({ length: 34 }, (_, i) => ({
  peak: 0.35 + (((i * 37) % 23) / 23) * 0.65,
  duration: 380 + ((i * 53) % 7) * 70,
  delay: ((i * 29) % 11) * -60,
}));

function Lane({ label, active, tone }: { label: string; active: boolean; tone: "caller" | "ploy" }) {
  const color = tone === "ploy" ? "bg-bait" : "bg-fg";
  return (
    <div className="flex items-center gap-3">
      <span className={`w-28 shrink-0 text-sm font-medium ${active ? (tone === "ploy" ? "text-bait" : "text-fg") : "text-muted"}`}>{label}</span>
      <span className="flex h-6 flex-1 items-center gap-[3px]" aria-hidden="true">
        {BARS.map((bar, i) => (
          <span
            key={i}
            className={`h-full w-[3px] origin-center rounded-full transition-colors ${active ? `${color} animate-vu` : "bg-line"}`}
            style={
              active
                ? { animationDuration: `${bar.duration}ms`, animationDelay: `${bar.delay}ms`, height: `${bar.peak * 100}%` }
                : { height: "3px" }
            }
          />
        ))}
      </span>
    </div>
  );
}

export function VoiceActivity({ speaking, ployLabel, live }: { speaking: Speaker | null; ployLabel: string; live: boolean }) {
  const callerActive = live && speaking === "caller";
  const ployActive = live && (speaking === "assistant" || speaking === "persona");
  const status = !live ? "Line idle" : callerActive ? "Caller is speaking" : ployActive ? `${ployLabel} is speaking` : "Listening";
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5" role="status" aria-live="polite">
      <span className="sr-only">{status}</span>
      <Lane label="Caller" active={callerActive} tone="caller" />
      <Lane label={ployLabel} active={ployActive} tone="ploy" />
    </div>
  );
}
