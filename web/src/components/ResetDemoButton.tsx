import { useState } from "react";
import { api } from "../api";
import { IconReset } from "./icons";

// One click resets the demo (no confirmation, by request).
export function ResetDemoButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const reset = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await api.reset(); // the dashboard clears on the demo:reset event
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="flex items-center gap-2 text-sm">
      {error && <span className="text-red-700">{error}</span>}
      <button
        onClick={reset}
        disabled={busy}
        aria-label="Reset demo"
        title="Reset demo"
        className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-60"
      >
        <IconReset size={20} className={busy ? "animate-spin" : ""} />
      </button>
    </span>
  );
}
