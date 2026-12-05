import { CallerPage } from "./CallerPage";
import DesignApp from "./design/App";
import { CallHeader } from "./components/CallHeader";
import { CallProgress } from "./components/CallProgress";
import { CashAppTestButton } from "./components/CashAppTestButton";
import { DetailsPanel } from "./components/DetailsPanel";
import { ResetDemoButton } from "./components/ResetDemoButton";
import { ResultCards } from "./components/ResultCards";
import { ScamMeter } from "./components/ScamMeter";
import { StartCallHero, VoiceProvider } from "./components/VoiceCallButton";
import { Transcript } from "./components/Transcript";
import { Panel } from "./components/ui";
import { FAKE, playScript } from "./fakeEvents";
import { StoreProvider, useStore } from "./store";

function FakeControls() {
  return (
    <span className="flex items-center gap-2 text-sm">
      <span className="text-neutral-500">Fake events:</span>
      <button onClick={() => playScript("legit")} className="rounded border border-neutral-300 px-2 py-1 hover:bg-neutral-50">
        Play legit call
      </button>
      <button onClick={() => playScript("scam")} className="rounded border border-neutral-300 px-2 py-1 hover:bg-neutral-50">
        Play scam call
      </button>
    </span>
  );
}

// Earlier calls (like the seeded one from last week) stay in the database for matching, but the
// screen only shows a call from the last few hours; otherwise it shows the big call button.
const RECENT_MS = 6 * 60 * 60 * 1000;

function Dashboard() {
  const { state, selected } = useStore();
  const current = selected && Date.now() - Date.parse(selected.call.startedAt) < RECENT_MS ? selected : undefined;
  return (
    <div className="flex h-full flex-col bg-neutral-100 text-neutral-900">
      <header className="flex items-center gap-4 border-b border-neutral-200 bg-white px-6 py-3">
        <h1 className="text-2xl font-bold">Ploy</h1>
        <div className="ml-auto flex items-center gap-3">
          {FAKE && <FakeControls />}
          <ResetDemoButton />
        </div>
      </header>
      <main className="min-h-0 flex-1 p-4">
        <Panel className="flex h-full min-h-0 flex-col">
          {current ? (
            <>
              <CallHeader call={current.call} />
              <CallProgress bundle={current} />
              <div className="mt-4 grid min-h-0 flex-1 grid-cols-[1fr_minmax(320px,400px)] border-t border-neutral-200">
                <div className="flex min-h-0 flex-col">
                  <Transcript call={current.call} typing={!!state.typing[current.call.id]} />
                  <ResultCards key={current.call.id} bundle={current} />
                  <CashAppTestButton />
                </div>
                <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-neutral-200 p-5">
                  <ScamMeter call={current.call} />
                  <DetailsPanel call={current.call} />
                </aside>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              {FAKE ? <p className="text-lg text-neutral-500">Play a fake call from the top right.</p> : <StartCallHero />}
            </div>
          )}
        </Panel>
      </main>
    </div>
  );
}

export default function App() {
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/caller") return <CallerPage />;
  if (path === "/design") return <DesignApp />;
  return (
    <StoreProvider>
      <VoiceProvider>
        <Dashboard />
      </VoiceProvider>
    </StoreProvider>
  );
}
