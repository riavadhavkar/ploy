import { useEffect, useState } from "react";
import { api } from "../api";
import { useStore } from "../store";
import type { CashAppResponse } from "@ploy/shared";

const AMOUNT = 2000;

export function CashAppTestButton() {
  const { state } = useStore();
  // Prefill from the latest hold (held or released, so a released hold can show SENT).
  const latest = state.bundles
    .map((b) => b.hold)
    .filter((h) => !!h)
    .sort((a, b) => b!.createdAt.localeCompare(a!.createdAt))[0];
  const [result, setResult] = useState<CashAppResponse>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => setResult(undefined), [latest?.id, latest?.status, state.resetCount]);

  if (!latest) return null;
  const send = async () => {
    setBusy(true);
    setError(undefined);
    try {
      setResult(await api.cashapp(latest.payeeHandle, AMOUNT));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-neutral-200 px-6 py-4">
      <div>
        <div className="text-sm text-neutral-500">Try it: what happens if Maria pays them anyway? (mock bank)</div>
        <button onClick={send} disabled={busy} className="mt-1 rounded-md border-2 border-neutral-900 px-4 py-2 text-lg font-semibold hover:bg-neutral-50 disabled:opacity-60">
          {busy ? "Sending…" : `Send $2,000 via Cash App to ${latest.payeeHandle}`}
        </button>
      </div>
      {result && (
        <div className="flex items-center gap-3">
          <span className={`text-5xl font-black ${result.status === "HELD" ? "text-red-700" : "text-green-700"}`}>{result.status}</span>
          {result.reason && <span className="max-w-md text-neutral-700">{result.reason}</span>}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
