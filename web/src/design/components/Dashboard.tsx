import type { ReactNode } from "react";
import { THESIS } from "../format";
import type { DashboardActions, DashboardState } from "../types";
import { CallHeader } from "./CallHeader";
import { CallList } from "./CallList";
import { CashAppTestButton } from "./CashAppTestButton";
import { CurrentGoal } from "./CurrentGoal";
import { DetailsPanel } from "./DetailsPanel";
import { IconShield, PloyMark } from "./icons";
import { ReasoningStream } from "./ReasoningStream";
import { ResetDemoButton } from "./ResetDemoButton";
import { ResultCards } from "./ResultCards";
import { ScamMeter } from "./ScamMeter";
import { Transcript } from "./Transcript";

const RULES = ["Never shares Maria's data", "Holds are reversible", "Reports need Maria's approval"];

function SafetyRules() {
  return (
    <section aria-labelledby="rules-title" className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface px-4 py-4">
      <h2 id="rules-title" className="text-sm font-semibold tracking-wide text-muted uppercase">
        {"Ploy's rules"}
      </h2>
      <ul className="flex flex-col gap-2">
        {RULES.map((rule) => (
          <li key={rule} className="flex items-start gap-2 text-[15px] leading-snug">
            <span className="mt-px text-bait">
              <IconShield size={18} />
            </span>
            {rule}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EmptyState() {
  return (
    <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 rounded-2xl border border-line bg-surface px-10 text-center">
      <div className="relative flex size-28 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 animate-breathe rounded-full ring-1 ring-bait/40" />
        <span className="absolute inset-4 animate-breathe rounded-full ring-1 ring-bait/60 [animation-delay:600ms]" />
        <PloyMark size={44} />
      </div>
      <div className="flex max-w-2xl flex-col gap-3">
        <h2 className="text-4xl font-semibold tracking-tight text-balance">{"All quiet on Maria's line."}</h2>
        <p className="text-xl leading-relaxed text-pretty text-muted">
          {"Ploy answers any number that isn't in Maria's contacts. Real callers leave a message. Scammers get put through to \"Maria\", and give away where the money should go."}
        </p>
      </div>
      <ol className="flex items-stretch gap-3 text-left" aria-label="How Ploy handles a call">
        {[
          ["Screens", "Answers as Maria's assistant"],
          ["Plays Maria", "Keeps a scammer talking until he names the payee"],
          ["Holds the payee", "Stops money to that account, everywhere"],
        ].map(([title, body], i) => (
          <li key={title} className="flex w-60 flex-col gap-1 rounded-xl border border-line bg-raised px-4 py-3">
            <span className="font-mono text-sm text-bait">Step {i + 1}</span>
            <span className="text-lg font-semibold">{title}</span>
            <span className="text-[15px] leading-snug text-muted">{body}</span>
          </li>
        ))}
      </ol>
      <p className="text-2xl font-bold text-bait">{THESIS}</p>
    </section>
  );
}

export function Dashboard({ state, actions, devTools }: { state: DashboardState; actions: DashboardActions; devTools?: ReactNode }) {
  const call = state.calls.find((c) => c.id === state.selectedCallId);
  const results = call ? state.results[call.id] : undefined;
  const ended = !!call?.endedAt;

  return (
    <div className="ploy-root flex h-screen min-h-[860px] w-full flex-col overflow-hidden bg-ink font-sans text-fg antialiased">
      <header className="flex items-center gap-6 px-5 py-3">
        <div className="flex items-center gap-3">
          <PloyMark size={34} />
          <div className="flex flex-col leading-tight">
            <span className="text-xl font-bold tracking-tight">Ploy</span>
            <span className="text-sm text-muted">{"Answering for Maria Lopez · Queens, NY"}</span>
          </div>
        </div>
        <p className="mx-auto text-2xl font-bold tracking-tight text-bait">{THESIS}</p>
        {devTools}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-3 px-3 pb-3">
        <aside className="flex min-h-0 flex-col gap-3" aria-label="Calls and rules">
          <CallList calls={state.calls} selectedCallId={call?.id} nowMs={state.nowMs} onSelectCall={actions.onSelectCall} />
          <SafetyRules />
          <div className="px-1 pb-1">
            <ResetDemoButton onResetDemo={actions.onResetDemo} />
          </div>
        </aside>

        <main className="flex min-h-0 flex-col gap-3">
          <CallHeader call={call} nowMs={state.nowMs} speaking={state.speaking} onEndCall={actions.onEndCall} />
          {call ? (
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,0.78fr)_minmax(0,1.1fr)_360px] gap-3">
              <Transcript call={call} liveCaption={state.liveCaption} />
              <div className="flex min-h-0 flex-col gap-3">
                <CurrentGoal call={call} />
                <ReasoningStream call={call} />
              </div>
              <div className="ploy-scroll flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
                {ended && results && (
                  <ResultCards
                    results={results}
                    onReleaseHold={() => actions.onReleaseHold(call.id)}
                    onApproveReport={() => actions.onApproveReport(call.id)}
                  />
                )}
                {ended && results?.hold && (
                  <CashAppTestButton
                    payee={results.hold.payeeHandle}
                    normalPayee="$RosasFlowersQNS"
                    amount={call.analysis?.extracted.amount ?? 2000}
                    result={state.cashTest}
                    onCashAppTest={actions.onCashAppTest}
                  />
                )}
                <ScamMeter call={call} />
                <DetailsPanel call={call} />
              </div>
            </div>
          ) : (
            <EmptyState />
          )}
        </main>
      </div>
    </div>
  );
}
