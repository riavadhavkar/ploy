import { formatMoney } from "../format";
import type { CashTestResult } from "../types";

export function CashAppTestButton({
  payee,
  normalPayee,
  amount,
  result,
  onCashAppTest,
}: {
  payee: string;
  normalPayee: string;
  amount: number;
  result?: CashTestResult;
  onCashAppTest: (payee: string, amount: number) => void;
}) {
  const held = result?.status === "HELD";
  return (
    <section aria-labelledby="cash-test-title" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cash-test-title" className="text-sm font-semibold tracking-wide text-muted uppercase">
          Test it
        </h2>
        <button
          type="button"
          onClick={() => onCashAppTest(normalPayee, amount)}
          className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline focus-visible:outline-2 focus-visible:outline-bait"
        >
          Try a normal payee
        </button>
      </div>
      <button
        type="button"
        onClick={() => onCashAppTest(payee, amount)}
        className="rounded-xl bg-fg px-4 py-3 text-left text-base font-semibold text-ink transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bait active:scale-[0.98]"
      >
        Send {formatMoney(amount)} via Cash App to <span className="font-mono">{payee}</span>
      </button>

      <div className="flex min-h-[84px] items-center gap-4" role="status" aria-live="assertive">
        {result ? (
          <>
            <span
              key={result.attempt}
              className={`shrink-0 animate-stamp rounded-lg border-4 px-4 py-1 font-mono text-5xl font-black tracking-tight ${
                held ? "border-scam text-scam" : "border-fg text-fg"
              }`}
            >
              {result.status}
            </span>
            <p key={`msg-${result.attempt}`} className="animate-rise text-[15px] leading-snug text-pretty">
              {held ? (
                <>
                  <span className="font-semibold text-scam">Stopped before it left.</span> {result.payee} is on hold, so Maria&apos;s{" "}
                  {formatMoney(result.amount)} stays put.
                </>
              ) : (
                <>
                  <span className="font-semibold">Sent.</span> {result.payee} has no hold, so normal payments go through.
                </>
              )}
            </p>
          </>
        ) : (
          <p className="text-[15px] leading-snug text-muted">Simulates Maria sending money from her phone after the call.</p>
        )}
      </div>
    </section>
  );
}
