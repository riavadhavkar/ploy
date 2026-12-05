import { useState } from "react";

export function ResetDemoButton({ onResetDemo }: { onResetDemo: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="w-fit text-sm text-muted/70 underline-offset-4 hover:text-muted hover:underline focus-visible:outline-2 focus-visible:outline-bait"
      >
        Reset demo
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Confirm reset">
      <span className="text-muted">Clear all calls and holds?</span>
      <button
        type="button"
        onClick={() => {
          setConfirming(false);
          onResetDemo();
        }}
        className="rounded-md bg-scam/15 px-2 py-0.5 font-semibold text-scam hover:bg-scam/25 focus-visible:outline-2 focus-visible:outline-scam"
      >
        Yes, reset
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="rounded-md px-2 py-0.5 text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-bait">
        Cancel
      </button>
    </div>
  );
}
