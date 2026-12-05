import { formatDay, formatMoney, formatPhone, THESIS } from "../format";
import type { Call } from "../types";

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`truncate text-base font-semibold ${value ? "text-fg" : "text-muted/60"}`}>{value ?? "Not yet"}</dd>
    </div>
  );
}

function PayeeNetwork({ call }: { call: Call }) {
  const nodes = [
    ...call.linked.map((l) => ({ id: l.id, number: formatPhone(l.from), note: `Report · ${formatDay(l.at)}`, current: false })),
    { id: call.id, number: formatPhone(call.from), note: "This call", current: true },
  ];
  const rowH = 52;
  const gap = 8;
  const height = nodes.length * rowH + (nodes.length - 1) * gap;
  const mid = height / 2;

  return (
    <div className="flex items-center" aria-label={`${nodes.length} phone numbers, one payee`}>
      <ul className="flex shrink-0 flex-col gap-2">
        {nodes.map((n) => (
          <li
            key={n.id}
            className={`flex h-[52px] w-[150px] flex-col justify-center rounded-lg px-2.5 ring-1 ring-inset ${n.current ? "bg-raised ring-fg/30" : "bg-ink ring-line"}`}
          >
            <span className="font-mono text-sm font-medium tracking-tight">{n.number}</span>
            <span className={`text-sm ${n.current ? "text-fg" : "text-muted"}`}>{n.note}</span>
          </li>
        ))}
      </ul>
      <svg className="h-full w-10 shrink-0" style={{ height }} viewBox={`0 0 40 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {nodes.map((_, i) => {
          const y = i * (rowH + gap) + rowH / 2;
          return (
            <path
              key={i}
              d={`M0 ${y} C20 ${y} 20 ${mid} 40 ${mid}`}
              fill="none"
              className="stroke-scam animate-draw"
              strokeWidth={2}
              pathLength={1}
              strokeDasharray="1"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          );
        })}
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl bg-scam px-3 py-3 text-ink">
        <span className="text-sm font-semibold">One payee</span>
        <span className="truncate font-mono text-[15px] font-bold tracking-tight">{call.payeeHandle}</span>
      </div>
    </div>
  );
}

export function DetailsPanel({ call }: { call: Call }) {
  if (call.mode === "trusted") return null;
  const ex = call.analysis?.extracted;
  const linkedCount = call.linked.length;

  return (
    <section aria-labelledby="details-title" className="flex flex-col gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
      <h2 id="details-title" className="text-sm font-semibold tracking-wide text-muted uppercase">
        What the caller revealed
      </h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="Claimed name" value={ex?.callerClaimedName} />
        <Field label="Organization" value={ex?.claimedOrganization} />
        <Field label="Payment method" value={ex?.paymentMethod} />
        <Field label="Amount" value={ex?.amount !== undefined ? formatMoney(ex.amount) : undefined} />
        <div className="col-span-2 flex flex-col gap-1.5">
          <dt className="text-sm text-muted">Urgency phrases</dt>
          <dd className="flex flex-wrap gap-1.5">
            {ex && ex.urgencyPhrases.length > 0 ? (
              ex.urgencyPhrases.map((p) => (
                <span key={p} className="animate-rise rounded-md bg-scam/12 px-2 py-0.5 text-sm font-medium text-scam ring-1 ring-inset ring-scam/30">
                  {`"${p}"`}
                </span>
              ))
            ) : (
              <span className="text-base font-semibold text-muted/60">None heard</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <div className="flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm text-muted">Payee</span>
            {call.payeeHandle ? (
              <span key={call.payeeHandle} className="w-fit animate-reveal truncate rounded-md font-mono text-2xl font-bold tracking-tight text-bait">
                {call.payeeHandle}
              </span>
            ) : (
              <span className="text-base font-semibold text-muted/60">{call.mode === "bait" ? "Ploy is asking how to pay" : "Not asked for money"}</span>
            )}
          </div>
          {call.timeToRevealSec !== undefined && (
            <div className="flex shrink-0 flex-col items-end gap-0.5">
              <span className="text-sm text-muted">Time to reveal</span>
              <span className="font-mono text-2xl font-semibold tabular-nums">{call.timeToRevealSec}s</span>
            </div>
          )}
        </div>

        {linkedCount > 0 && (
          <div className="flex animate-rise flex-col gap-3 rounded-xl bg-ink/60 p-3 ring-1 ring-inset ring-scam/30">
            <p className="text-[15px] leading-snug font-semibold text-pretty">
              Payee seen in {linkedCount} earlier {linkedCount === 1 ? "report" : "reports"} from different numbers
            </p>
            <PayeeNetwork call={call} />
            <p className="text-lg leading-tight font-bold text-bait">{THESIS}</p>
          </div>
        )}
      </div>
    </section>
  );
}
