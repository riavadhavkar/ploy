import { currentGoal, formatMoney, formatPhone } from "../format";
import type { Call } from "../types";
import { IconCheck, IconTarget } from "./icons";

type Item = { key: string; label: string; value?: string; match: RegExp };

function checklist(call: Call): Item[] {
  const ex = call.analysis?.extracted;
  const baited = call.mode === "bait" || call.transcript.some((t) => t.speaker === "persona");
  if (baited) {
    return [
      { key: "method", label: "Payment method", value: ex?.paymentMethod, match: /payment method/i },
      { key: "payee", label: "Payee", value: ex?.payeeHandle, match: /payee/i },
      { key: "amount", label: "Amount", value: ex?.amount !== undefined ? formatMoney(ex.amount) : undefined, match: /amount/i },
      { key: "recipient", label: "Recipient name", value: ex?.recipientName, match: /recipient/i },
    ];
  }
  const callerTurns = call.transcript.filter((t) => t.speaker === "caller");
  const phone = callerTurns.map((t) => t.text.match(/\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/)?.[0]).find(Boolean);
  const who = [ex?.callerClaimedName, ex?.claimedOrganization].filter(Boolean).join(", ");
  return [
    { key: "who", label: "Who's calling", value: who || undefined, match: /who/i },
    { key: "what", label: "What it's about", value: callerTurns.length >= 2 ? "Explained" : undefined, match: /wants|about/i },
    { key: "callback", label: "Callback number", value: phone ? formatPhone(phone) : undefined, match: /callback/i },
  ];
}

function endedHeadline(call: Call): string {
  switch (call.outcome) {
    case "scam_baited":
      return "Payee confirmed and held";
    case "message_taken":
      return "Message taken for Maria";
    case "trusted_passed":
      return "Passed straight to Maria";
    default:
      return "Caller hung up";
  }
}

export function CurrentGoal({ call }: { call: Call }) {
  const ended = !!call.endedAt;
  const goal = currentGoal(call);
  if (call.mode === "trusted") return null;
  const items = checklist(call);
  const found = items.filter((i) => i.value).length;
  const headline = ended ? endedHeadline(call) : goal ? goal.charAt(0).toUpperCase() + goal.slice(1) : "Listening";

  return (
    <section
      aria-labelledby="goal-title"
      className={`flex flex-col gap-3 rounded-2xl border px-5 py-4 ${ended ? "border-line bg-surface" : "border-bait/60 bg-bait/[0.06]"}`}
    >
      <div className="flex items-center gap-3">
        <span className={`flex size-9 items-center justify-center rounded-full ${ended ? "bg-raised text-fg" : "bg-bait text-ink"}`}>
          {ended ? <IconCheck size={18} /> : <IconTarget size={18} />}
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 id="goal-title" className={`text-sm font-semibold tracking-wide uppercase ${ended ? "text-muted" : "text-bait"}`}>
            {ended ? "Call goal" : "Current goal"}
          </h2>
          <p key={headline} className="animate-rise text-2xl leading-tight text-balance font-semibold tracking-tight">
            {headline}
          </p>
        </div>
        <span className="ml-auto shrink-0 font-mono text-sm text-muted">
          {found} of {items.length} found
        </span>
      </div>
      <ul className={`grid gap-2 ${items.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
        {items.map((item) => {
          const active = !ended && !!goal && item.match.test(goal);
          return (
            <li
              key={item.key}
              className={`flex min-w-0 flex-col gap-1 rounded-xl px-3 py-2.5 ring-1 ring-inset transition-colors ${
                active ? "bg-bait/15 ring-bait" : item.value ? "bg-raised ring-line" : "bg-transparent ring-line"
              }`}
            >
              <span className="flex items-center gap-1.5 text-sm text-muted">
                {item.value ? (
                  <span className="flex size-4 items-center justify-center rounded-full bg-bait text-ink">
                    <IconCheck size={11} strokeWidth={3} />
                  </span>
                ) : (
                  <span className={`size-4 rounded-full border border-dashed ${active ? "border-bait" : "border-muted"}`} />
                )}
                {item.label}
              </span>
              <span className={`truncate text-[15px] font-semibold ${item.value ? "text-fg" : active ? "text-bait" : "text-muted"}`}>
                {item.value ?? (active ? "Asking now" : ended ? "Not given" : "Not yet")}
                {item.value && active && <span className="font-normal text-bait"> · confirming</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
