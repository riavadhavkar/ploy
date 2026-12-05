import type { ReactNode } from "react";
import { THESIS } from "../format";
import type { DashboardActions, DashboardState } from "../types";
import { CallHeader } from "./CallHeader";
import { CallList } from "./CallList";
import { CurrentGoal } from "./CurrentGoal";
import { PloyMark } from "./icons";
import { ResetDemoButton } from "./ResetDemoButton";
import { ResultCards } from "./ResultCards";
import { ScamMeter } from "./ScamMeter";
import { Transcript } from "./Transcript";

function EmptyState() {
  return (
    <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 rounded-2xl border border-line bg-surface px-10 text-center">
      <PloyMark size={44} />
      <div className="flex max-w-xl flex-col gap-3">
        <h2 className="text-4xl font-semibold tracking-tight text-balance">{"All quiet on Maria's line."}</h2>
        <p className="text-xl leading-relaxed text-pretty text-muted">
          {"Ploy answers any number that isn't in Maria's contacts and stops scammers from getting paid."}
        </p>
      </div>
    </section>
  );
}

export function Dashboard({ state, actions, devTools }: { state: DashboardState; actions: DashboardActions; devTools?: ReactNode }) {
  const call = state.calls.find((c) => c.id === state.selectedCallId);
  const results = call ? state.results[call.id] : undefined;
  const ended = !!call?.endedAt;

  return (
    <div className="ploy-root flex h-screen min-h-[760px] w-full flex-col overflow-hidden bg-ink font-sans text-fg antialiased">
      <header className="flex items-center gap-6 px-5 py-3">
        <div className="flex items-center gap-3">
          <PloyMark size={34} />
          <div className="flex flex-col leading-tight">
            <span className="text-xl font-bold tracking-tight">Ploy</span>
            <span className="text-sm text-muted">{"Answering for Maria Lopez"}</span>
          </div>
        </div>
        <p className="mx-auto text-2xl font-bold tracking-tight text-bait">{THESIS}</p>
        {devTools}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-3 px-3 pb-3">
        <aside className="flex min-h-0 flex-col gap-3" aria-label="Calls">
          <CallList calls={state.calls} selectedCallId={call?.id} nowMs={state.nowMs} onSelectCall={actions.onSelectCall} />
          <div className="px-1 pb-1">
            <ResetDemoButton onResetDemo={actions.onResetDemo} />
          </div>
        </aside>

        <main className="flex min-h-0 flex-col gap-3">
          <CallHeader call={call} nowMs={state.nowMs} speaking={state.speaking} onEndCall={actions.onEndCall} />
          {call ? (
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_440px] gap-3">
              <Transcript call={call} liveCaption={state.liveCaption} />
              <div className="ploy-scroll flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
                <ScamMeter call={call} />
                <CurrentGoal call={call} />
                {ended && results && (
                  <ResultCards
                    results={results}
                    onReleaseHold={() => actions.onReleaseHold(call.id)}
                    onApproveReport={() => actions.onApproveReport(call.id)}
                  />
                )}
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
