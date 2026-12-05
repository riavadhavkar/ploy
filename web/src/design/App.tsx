import { useEffect, useState } from "react";
import { Dashboard } from "./components/Dashboard";
import {
  cvsCall,
  cvsResults,
  CVS_CALL_ID,
  LIVE_CAPTION_START,
  LIVE_CAPTION_TEXT,
  olderCalls,
  SCAM_CALL_ID,
  SCAM_END_SEC,
  scamCall,
  scamResults,
} from "./mock";
import type { CallResults, CashTestResult, DashboardActions, DashboardState, Speaker } from "./types";

type ScenarioId = "empty" | "legit" | "live" | "ended";
type Scenario = { id: ScenarioId; createdAt: number; offsetSec: number; speed: number };

const SCENARIOS: { id: ScenarioId; label: string }[] = [
  { id: "empty", label: "Empty" },
  { id: "legit", label: "Legit ended" },
  { id: "live", label: "Scam live" },
  { id: "ended", label: "Scam ended" },
];

const MID_BAIT_SEC = 56;

function scenarioFor(id: ScenarioId, opts?: { replay?: boolean; justEnded?: boolean }): Scenario {
  const createdAt = Date.now();
  if (id === "live") return { id, createdAt, offsetSec: opts?.replay ? 0 : MID_BAIT_SEC, speed: opts?.replay ? 1.6 : 1 };
  if (id === "ended") return { id, createdAt, offsetSec: opts?.justEnded ? SCAM_END_SEC : 4 * 60, speed: 1 };
  return { id, createdAt, offsetSec: 0, speed: 1 };
}

function resultsFor(id: ScenarioId): Record<string, CallResults> {
  if (id === "empty") return {};
  if (id === "ended") return { [CVS_CALL_ID]: cvsResults(), [SCAM_CALL_ID]: scamResults() };
  return { [CVS_CALL_ID]: cvsResults() };
}

function defaultSelection(id: ScenarioId): string | undefined {
  if (id === "empty") return undefined;
  return id === "legit" ? CVS_CALL_ID : SCAM_CALL_ID;
}

function DevSwitcher({ current, onPick, onReplay }: { current: ScenarioId; onPick: (id: ScenarioId) => void; onReplay: () => void }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Preview state (dev only)">
      <span className="font-mono text-sm text-muted/70">dev</span>
      <div className="flex rounded-lg bg-surface p-0.5 ring-1 ring-line">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s.id)}
            aria-pressed={current === s.id}
            className={`rounded-md px-2.5 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-bait ${
              current === s.id ? "bg-raised text-fg" : "text-muted hover:text-fg"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onReplay}
        className="rounded-lg px-2.5 py-1 text-sm font-medium text-bait ring-1 ring-bait/50 hover:bg-bait/10 focus-visible:outline-2 focus-visible:outline-bait"
      >
        Replay scam call
      </button>
    </div>
  );
}

export default function App() {
  const [anchor] = useState(() => Date.now());
  const [scenario, setScenario] = useState<Scenario>(() => scenarioFor("live"));
  const [selectedId, setSelectedId] = useState<string | undefined>(SCAM_CALL_ID);
  const [results, setResults] = useState<Record<string, CallResults>>(() => resultsFor("live"));
  const [cashTest, setCashTest] = useState<CashTestResult>();
  const [realNow, setRealNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setRealNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  const scamStartMs = scenario.createdAt - scenario.offsetSec * 1000;
  const elapsedSec = scenario.offsetSec + ((realNow - scenario.createdAt) / 1000) * scenario.speed;
  const live = scenario.id === "live";

  const calls = (() => {
    if (scenario.id === "empty") return [];
    const base = [cvsCall(anchor), ...olderCalls(anchor)];
    if (scenario.id === "legit") return base;
    return [scamCall(scamStartMs, live ? elapsedSec : Infinity, !live, anchor), ...base];
  })();

  let liveCaption: DashboardState["liveCaption"];
  let speaking: Speaker | null = null;
  if (live) {
    if (elapsedSec >= LIVE_CAPTION_START) {
      const words = LIVE_CAPTION_TEXT.split(" ");
      const n = Math.min(words.length, Math.floor((elapsedSec - LIVE_CAPTION_START) * 3.2) + 1);
      liveCaption = { speaker: "persona", text: words.slice(0, n).join(" "), done: n === words.length };
      speaking = "persona";
    } else {
      const last = calls[0]?.transcript.at(-1);
      if (last && elapsedSec - (Date.parse(last.at) - scamStartMs) / 1000 < 3.5) speaking = last.speaker;
    }
  }

  const state: DashboardState = {
    calls,
    selectedCallId: selectedId,
    nowMs: live ? scamStartMs + elapsedSec * 1000 : realNow,
    speaking,
    liveCaption: live && selectedId === SCAM_CALL_ID ? liveCaption : undefined,
    results,
    cashTest,
  };

  const goTo = (id: ScenarioId, opts?: { replay?: boolean; justEnded?: boolean }) => {
    setScenario(scenarioFor(id, opts));
    setSelectedId(defaultSelection(id));
    setResults(resultsFor(id));
    setCashTest(undefined);
  };

  const actions: DashboardActions = {
    onSelectCall: setSelectedId,
    onEndCall: () => goTo("ended", { justEnded: true }),
    onReleaseHold: (callId) =>
      setResults((r) => {
        const hold = r[callId]?.hold;
        return hold ? { ...r, [callId]: { ...r[callId], hold: { ...hold, status: "released" } } } : r;
      }),
    onApproveReport: (callId) =>
      setResults((r) => {
        const report = r[callId]?.report;
        return report ? { ...r, [callId]: { ...r[callId], report: { ...report, status: "approved" } } } : r;
      }),
    onCashAppTest: (payee, amount) => {
      const held = Object.values(results).some((r) => r.hold?.payeeHandle === payee && r.hold.status === "held");
      setCashTest((prev) => ({ status: held ? "HELD" : "SENT", payee, amount, attempt: (prev?.attempt ?? 0) + 1 }));
    },
    onResetDemo: () => goTo("empty"),
  };

  return (
    <Dashboard
      state={state}
      actions={actions}
      devTools={import.meta.env.DEV ? <DevSwitcher current={scenario.id} onPick={(id) => goTo(id)} onReplay={() => goTo("live", { replay: true })} /> : undefined}
    />
  );
}
