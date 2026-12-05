import { callerLabel, callStatus, formatWhen, STATUS_LABEL, type CallStatus } from "../format";
import type { Call } from "../types";
import { IconFlag } from "./icons";

const STATUS_STYLE: Record<CallStatus, string> = {
  live: "bg-bait text-ink",
  scam_stopped: "bg-scam/15 text-scam",
  message_taken: "bg-fg/10 text-fg",
  contact: "bg-fg/10 text-fg",
  hung_up: "bg-transparent text-muted ring-1 ring-inset ring-line",
};

export function CallList({
  calls,
  selectedCallId,
  nowMs,
  onSelectCall,
}: {
  calls: Call[];
  selectedCallId?: string;
  nowMs: number;
  onSelectCall: (id: string) => void;
}) {
  return (
    <section aria-labelledby="recent-calls" className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line bg-surface">
      <header className="flex items-baseline justify-between px-4 pt-4 pb-3">
        <h2 id="recent-calls" className="text-base font-semibold">
          Recent calls
        </h2>
        <span className="font-mono text-sm text-muted">{calls.length}</span>
      </header>
      {calls.length === 0 ? (
        <p className="px-4 pb-4 text-[15px] leading-relaxed text-muted">No calls yet. Ploy picks up unknown numbers for Maria.</p>
      ) : (
        <ul className="ploy-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-2 pb-2">
          {calls.map((call) => {
            const status = callStatus(call);
            const selected = call.id === selectedCallId;
            return (
              <li key={call.id}>
                <button
                  type="button"
                  onClick={() => onSelectCall(call.id)}
                  aria-pressed={selected}
                  className={`flex w-full flex-col gap-2 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-bait ${
                    selected ? "bg-raised ring-1 ring-line" : "hover:bg-raised/60"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`truncate text-[15px] font-medium ${call.contactName ? "" : "font-mono tracking-tight"}`}>
                      {callerLabel(call)}
                    </span>
                    <span className="shrink-0 font-mono text-sm text-muted">{formatWhen(call.startedAt, nowMs)}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-sm font-medium ${STATUS_STYLE[status]}`}>
                      {status === "live" && (
                        <span className="relative flex size-2">
                          <span className="absolute inline-flex size-full animate-ping-slow rounded-full bg-ink/60" />
                          <span className="relative inline-flex size-2 rounded-full bg-ink" />
                        </span>
                      )}
                      {STATUS_LABEL[status]}
                    </span>
                    {call.knownScamNumber && (
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-scam">
                        <IconFlag size={14} />
                        Known scam number
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
