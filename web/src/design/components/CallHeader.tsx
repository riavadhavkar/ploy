import { callerLabel, callStatus, formatClock, MODE_LABEL, secondsSince, STATUS_LABEL } from "../format";
import type { Call, Speaker } from "../types";
import { IconFlag, IconPhone, IconPhoneOff } from "./icons";
import { VoiceActivity } from "./VoiceActivity";

export function CallHeader({
  call,
  nowMs,
  speaking,
  onEndCall,
}: {
  call?: Call;
  nowMs: number;
  speaking: Speaker | null;
  onEndCall: (id: string) => void;
}) {
  if (!call) {
    return (
      <section aria-label="Call status" className="flex items-center gap-6 rounded-2xl border border-line bg-surface px-6 py-4">
        <span className="flex size-12 items-center justify-center rounded-full bg-raised text-muted">
          <IconPhone size={22} />
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="text-xl font-semibold">No call right now</p>
          <p className="text-[15px] text-muted">Ploy will pick up the next unknown number.</p>
        </div>
        <div className="ml-auto w-[420px]">
          <VoiceActivity speaking={null} ployLabel="Ploy" live={false} />
        </div>
      </section>
    );
  }

  const live = !call.endedAt;
  const status = callStatus(call);
  const durationSec = secondsSince(call.startedAt, call.endedAt ?? nowMs);
  const ployLabel = call.mode === "bait" ? "Ploy as Maria" : "Assistant";
  const isBait = call.mode === "bait";
  const scam = status === "scam_stopped";

  return (
    <section
      aria-label="Call status"
      className={`flex items-center gap-6 rounded-2xl border px-6 py-4 transition-colors duration-700 ${
        live && isBait ? "border-bait/50 bg-surface" : "border-line bg-surface"
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex items-center gap-2 text-sm font-medium text-muted">
          {live ? (
            <>
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping-slow rounded-full bg-scam" />
                <span className="relative inline-flex size-2.5 rounded-full bg-scam" />
              </span>
              <span className="text-fg">Incoming call</span>
            </>
          ) : (
            <span>Call ended</span>
          )}
          <span aria-hidden="true">·</span>
          <span>{call.contactName ? "Saved contact" : "Not in Maria's contacts"}</span>
          {call.knownScamNumber && (
            <span className="inline-flex items-center gap-1 text-scam">
              <IconFlag size={14} /> Known scam number
            </span>
          )}
        </p>
        <p className={`truncate text-3xl font-semibold tracking-tight ${call.contactName ? "" : "font-mono"}`}>{callerLabel(call)}</p>
      </div>

      <div className="flex flex-col items-start gap-1.5">
        <span className="text-sm font-medium text-muted">{live ? "Mode" : "Result"}</span>
        <span
          className={`rounded-lg px-3 py-1.5 text-base font-semibold ${
            !live
              ? scam
                ? "bg-scam text-ink"
                : "bg-fg/10 text-fg"
              : isBait
                ? "bg-bait text-ink"
                : "bg-fg/10 text-fg"
          }`}
        >
          {live ? MODE_LABEL[call.mode] : status === "contact" ? MODE_LABEL.trusted : STATUS_LABEL[status]}
        </span>
      </div>

      <div className="flex flex-col items-start gap-1.5">
        <span className="text-sm font-medium text-muted">{live ? "On call" : "Lasted"}</span>
        <span className="font-mono text-3xl font-medium tabular-nums">{formatClock(durationSec)}</span>
      </div>

      <div className="ml-auto flex min-w-0 max-w-[440px] flex-1">
        <VoiceActivity speaking={speaking} ployLabel={ployLabel} live={live} />
      </div>

      {live && (
        <button
          type="button"
          onClick={() => onEndCall(call.id)}
          className="flex shrink-0 items-center gap-2 rounded-xl bg-scam px-5 py-3 text-base font-semibold text-ink transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scam active:scale-95"
        >
          <IconPhoneOff size={20} />
          End call
        </button>
      )}
    </section>
  );
}
