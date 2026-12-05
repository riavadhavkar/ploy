import type { ComponentType, ReactNode } from "react";
import type { CallResults } from "../types";
import { IconBell, IconFile, IconLock } from "./icons";

function Card({
  Icon,
  title,
  status,
  statusTone,
  action,
  why,
  children,
}: {
  Icon: ComponentType<{ size?: number }>;
  title: string;
  status: string;
  statusTone: "scam" | "neutral" | "done";
  action?: ReactNode;
  why: string;
  children: ReactNode;
}) {
  const tone =
    statusTone === "scam" ? "bg-scam text-ink" : statusTone === "done" ? "bg-fg/10 text-fg" : "bg-transparent text-bait ring-1 ring-inset ring-bait/60";
  return (
    <li className="flex animate-rise flex-col gap-2 rounded-xl border border-line bg-raised px-4 py-3">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink text-fg">
          <Icon size={17} />
        </span>
        <h3 className="text-base font-semibold">{title}</h3>
        <span className={`rounded-md px-2 py-0.5 text-sm font-semibold ${tone}`}>{status}</span>
        {action && <span className="ml-auto">{action}</span>}
      </div>
      <div className="text-[15px] leading-relaxed">{children}</div>
      <p className="text-sm leading-relaxed text-muted">
        <span className="font-semibold text-fg/80">Why: </span>
        {why}
      </p>
    </li>
  );
}

const actionClass =
  "rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bait";

export function ResultCards({
  results,
  onReleaseHold,
  onApproveReport,
}: {
  results: CallResults;
  onReleaseHold: () => void;
  onApproveReport: () => void;
}) {
  const { hold, report, alert } = results;
  if (!hold && !report && !alert) return null;
  return (
    <section aria-labelledby="results-title" className="flex flex-col gap-3">
      <h2 id="results-title" className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
        After the call
      </h2>
      <ul className="flex flex-col gap-2.5">
        {hold && (
          <Card
            Icon={IconLock}
            title="Payee held"
            status={hold.status === "held" ? "Held" : "Released"}
            statusTone={hold.status === "held" ? "scam" : "done"}
            why={hold.why}
            action={
              hold.status === "held" ? (
                <button type="button" onClick={onReleaseHold} className={`${actionClass} text-muted ring-1 ring-line hover:bg-ink hover:text-fg`}>
                  Release hold
                </button>
              ) : undefined
            }
          >
            <span className="font-mono font-semibold">{hold.payeeHandle}</span>
            {hold.status === "held" ? " can't receive money from Maria. Reversible any time." : " is released. Payments will go through again."}
          </Card>
        )}
        {report && (
          <Card
            Icon={IconFile}
            title="Fraud report"
            status={report.status === "draft" ? "Draft" : "Approved"}
            statusTone={report.status === "draft" ? "neutral" : "done"}
            why={report.why}
            action={
              report.status === "draft" ? (
                <button type="button" onClick={onApproveReport} className={`${actionClass} bg-bait text-ink hover:bg-bait/90`}>
                  Approve
                </button>
              ) : undefined
            }
          >
            {report.summary}
            {report.status === "approved" && <span className="text-muted"> Sent to the FTC with Maria&apos;s approval.</span>}
          </Card>
        )}
        {alert && (
          <Card Icon={IconBell} title="Alert to Maria" status="Plain English" statusTone="done" why={alert.why}>
            <span className="text-pretty">{`"${alert.body}"`}</span>
          </Card>
        )}
      </ul>
    </section>
  );
}
