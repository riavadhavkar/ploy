import type { Call } from "@ploy/shared";
import { dollars, formatFrom, paymentMethodLabel, shortDate } from "../format";
import { Label } from "./ui";

const Row = ({ k, v }: { k: string; v?: string }) =>
  v ? (
    <div className="flex justify-between gap-4 py-0.5 text-lg">
      <span className="text-neutral-500">{k}</span>
      <span className="text-right font-semibold">{v}</span>
    </div>
  ) : null;

export function DetailsPanel({ call }: { call: Call }) {
  const x = call.analysis?.extracted;
  const payee = call.payeeHandle ?? x?.payeeHandle;
  const n = call.linked.length;
  return (
    <div className="flex flex-col gap-4">
      {x && (
        <div className="border-t border-neutral-200 pt-4">
          <Label>Extracted details</Label>
          <div className="mt-1">
            <Row k="Claimed name" v={x.callerClaimedName} />
            <Row k="Organization" v={x.claimedOrganization} />
            <Row k="Payment method" v={x.paymentMethod && paymentMethodLabel[x.paymentMethod]} />
            <Row k="Amount" v={x.amount !== undefined ? dollars(x.amount) : undefined} />
            <Row k="Recipient" v={x.recipientName} />
            <Row k="Urgency" v={x.urgencyPhrases.length ? x.urgencyPhrases.join(" · ") : undefined} />
          </div>
          {payee && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border-2 border-red-700 bg-red-50 px-4 py-2 text-red-700">
              <div className="text-2xl font-bold break-all">Payee: {payee}</div>
              {call.timeToRevealSec !== undefined && <div className="shrink-0 text-sm">Time to reveal: {call.timeToRevealSec}s</div>}
            </div>
          )}
        </div>
      )}

      {n > 0 && (
        <div className="border-t border-neutral-200 pt-4">
          <h3 className="text-xl font-bold">
            Payee seen in {n} earlier {n === 1 ? "report" : "reports"} from different numbers
          </h3>
          <ul className="mt-1">
            {call.linked.map((l) => (
              <li key={l.id} className="flex justify-between text-lg">
                <span>{formatFrom(l.from)}</span>
                <span className="text-neutral-500">{shortDate(l.at)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-lg font-bold text-red-700">Block the payee, not the number.</p>
        </div>
      )}

      {call.evidence.length > 0 && (
        <div className="border-t border-neutral-200 pt-4">
          <Label>Evidence</Label>
          {call.evidence.map((e) => (
            <div key={e.claim} className="mt-1">
              <div className="text-neutral-500">Claim: {e.claim}</div>
              <div className="text-lg">{e.finding}</div>
              <a href={e.sourceUrl} target="_blank" rel="noreferrer" className="text-blue-700 underline">
                {e.sourceTitle}
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
