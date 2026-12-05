import { CallerPage } from "./CallerPage";
import DesignApp from "./design/App";
import { CallHeader } from "./components/CallHeader";
import { CallList } from "./components/CallList";
import { CashAppTestButton } from "./components/CashAppTestButton";
import { DetailsPanel } from "./components/DetailsPanel";
import { ResetDemoButton } from "./components/ResetDemoButton";
import { ResultCards } from "./components/ResultCards";
import { ScamMeter } from "./components/ScamMeter";
import { VoiceCallButton } from "./components/VoiceCallButton";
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

function Dashboard() {
  const { state, selected } = useStore();
  return (
    <div className="flex h-full flex-col bg-neutral-100 text-neutral-900">
      <header className="flex items-center gap-4 border-b border-neutral-200 bg-white px-6 py-3">
        <h1 className="text-2xl font-bold">Ploy · Maria's calls</h1>
        <span className="text-lg text-neutral-500">Block the payee, not the number.</span>
        <div className="ml-auto flex items-center gap-5">
          {FAKE && <FakeControls />}
          {!FAKE && <VoiceCallButton />}
          <ResetDemoButton />
        </div>
      </header>
      <main className="grid min-h-0 flex-1 grid-cols-[minmax(240px,300px)_1fr_minmax(320px,420px)] gap-4 p-4">
        <CallList />
        <Panel className="flex min-h-0 flex-col">
          {selected ? (
            <>
              <CallHeader call={selected.call} />
              <Transcript call={selected.call} typing={!!state.typing[selected.call.id]} />
              <ResultCards key={selected.call.id} bundle={selected} />
              <CashAppTestButton />
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-lg text-neutral-500">Waiting for an incoming call.</div>
          )}
        </Panel>
        <Panel className="min-h-0 overflow-y-auto p-5">
          {selected ? (
            <div className="flex flex-col gap-4">
              <ScamMeter call={selected.call} />
              <DetailsPanel call={selected.call} />
            </div>
          ) : (
            <p className="text-neutral-500">The scam score and call details appear here.</p>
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
      <Dashboard />
    </StoreProvider>
  );
}
