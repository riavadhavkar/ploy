import type { Call } from "@ploy/shared";
import { dollars, formatFrom, paymentMethodLabel, shortDate } from "../format";
import { Label } from "./ui";

const Row = ({ k, v }: { k: string; v?: string }) => (
  <div className="flex justify-between gap-4 py-1 text-base">
    <span className="text-neutral-500">{k}</span>
    <span className={`text-right font-semibold ${v ? "" : "font-normal text-neutral-400"}`}>{v ?? "Not yet"}</span>
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-t border-neutral-200 pt-4">
    <Label>{title}</Label>
    <div className="mt-1">{children}</div>
  </div>
);

// The extractor sometimes puts a relationship ("grandson", "your nephew") in the name field.
const RELATION =
  /^(?:(?:my|your|her|maria'?s)\s+)?(grand(?:son|daughter|child|kid)|son|daughter|nephew|niece|cousin|brother|sister|husband|wife|uncle|aunt|friend|neighbor|lawyer|attorney|doctor)$/i;

function whoTheyClaim(name?: string, org?: string): { k: string; v?: string }[] {
  const rel = name?.trim().match(RELATION)?.[1];
  const rows = [rel ? { k: "Claims to be", v: `Maria's ${rel.toLowerCase()}` } : { k: "Name", v: name }];
  if (org) rows.push({ k: "Calling from", v: org });
  return rows;
}

export function DetailsPanel({ call }: { call: Call }) {
  const x = call.analysis?.extracted;
  const payee = call.payeeHandle ?? x?.payeeHandle;
  const n = call.linked.length;
  if (!x) return null;
  const asksForMoney = !!(x.paymentMethod || x.amount != null || payee);

  return (
    <div className="flex flex-col gap-4">
      <Section title="Who they say they are">
        {whoTheyClaim(x.callerClaimedName, x.claimedOrganization).map((r) => (
          <Row key={r.k} k={r.k} v={r.v} />
        ))}
        <Row k="Number" v={formatFrom(call.from)} />
      </Section>

      {(asksForMoney || call.mode === "bait") && (
        <Section title="What they want">
          <Row k="Amount" v={x.amount != null ? dollars(x.amount) : undefined} />
          <Row k="Paid by" v={x.paymentMethod && paymentMethodLabel[x.paymentMethod]} />
          <Row k="Paid to" v={x.recipientName ?? payee} />
        </Section>
      )}

      {x.urgencyPhrases.length > 0 && (
        <Section title="Pressure they used">
          <div className="flex flex-wrap gap-1.5">
            {x.urgencyPhrases.map((p) => (
              <span key={p} className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm text-amber-900">
                “{p}”
              </span>
            ))}
          </div>
        </Section>
      )}

      {payee && (
        <div className="rounded-lg border-2 border-red-600 bg-red-50 px-4 py-3 text-red-900">
          <div className="flex items-center justify-between gap-3 text-sm font-semibold">
            <span>Where they want the money sent</span>
            {call.timeToRevealSec !== undefined && <span className="font-normal">found in {call.timeToRevealSec}s</span>}
          </div>
          <div className="mt-1 text-2xl font-bold break-all">{payee}</div>
        </div>
      )}

      {n > 0 && (
        <div className="rounded-lg border border-red-200 bg-white px-4 py-3">
          <div className="text-lg font-bold text-red-800">
            This payee was reported {n} {n === 1 ? "time" : "times"} before, from different numbers
          </div>
          <ul className="mt-2 flex flex-col gap-1">
            {call.linked.map((l) => (
              <li key={l.id} className="flex justify-between text-base">
                <span>{formatFrom(l.from)}</span>
                <span className="text-neutral-500">{shortDate(l.at)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-neutral-700">
            Scammers change numbers, but they keep the account the money goes to. <span className="font-bold text-red-800">Block the payee, not the number.</span>
          </p>
        </div>
      )}

      {call.evidence.length > 0 && (
        <Section title="Fact check">
          {call.evidence.map((e) => (
            <div key={e.claim} className="mt-2 rounded-lg bg-neutral-50 p-3">
              <div className="text-sm text-neutral-500">They said: {e.claim}</div>
              <div className="text-base">{e.finding}</div>
              <a href={e.sourceUrl} target="_blank" rel="noreferrer" className="text-sm text-sky-700 underline">
                {e.sourceTitle}
              </a>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
