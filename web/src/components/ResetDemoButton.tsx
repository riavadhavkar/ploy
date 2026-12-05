import { useState } from "react";
import { api } from "../api";
import { IconReset } from "./icons";

export function ResetDemoButton() {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const reset = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await api.reset(); // the dashboard clears on the demo:reset event
      setConfirming(false);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!confirming)
    return (
      <button
        onClick={() => setConfirming(true)}
        aria-label="Reset demo"
        title="Reset demo"
        className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
      >
        <IconReset size={20} />
      </button>
    );
  return (
    <span className="flex items-center gap-2 text-sm">
      <span className="text-neutral-600">Clear all calls and holds?</span>
      <button onClick={reset} disabled={busy} className="rounded border border-neutral-400 px-2 py-1 hover:bg-neutral-50 disabled:opacity-60">
        {busy ? "Resetting…" : "Yes, reset"}
      </button>
      <button onClick={() => setConfirming(false)} disabled={busy} className="text-neutral-500 underline">
        Cancel
      </button>
      {error && <span className="text-red-700">{error}</span>}
    </span>
  );
}
