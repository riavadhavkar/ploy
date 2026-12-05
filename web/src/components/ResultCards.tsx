import { useState } from "react";
import { api } from "../api";
import { useStore } from "../store";
import type { CallBundle } from "@ploy/shared";
import { Chip } from "./ui";

const Card = ({ title, status, why, children }: { title: string; status?: React.ReactNode; why: string; children: React.ReactNode }) => (
  <div className="flex flex-col rounded-lg border border-neutral-200 bg-white p-4">
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="text-lg font-bold">{title}</h3>
      {status}
    </div>
    <div className="flex-1">{children}</div>
    <p className="mt-3 text-sm text-neutral-600">
      <span className="font-semibold">Why:</span> {why}
    </p>
  </div>
);

const alertWhy = {
  scam_blocked: "Maria should know someone tried to scam her, and what Ploy did about it.",
  scam_no_payee: "Maria should know someone tried to scam her, even though no payee was captured.",
  message: "Legit callers leave a message; Maria gets a one-line summary.",
};

export function ResultCards({ bundle }: { bundle: CallBundle }) {
  const { dispatch } = useStore();
  const { hold, report, alert, call } = bundle;
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(undefined);
    }
  };

  if (!call.endedAt || (!hold && !report && !alert)) return null;

  return (
    <div className="border-t border-neutral-200 px-6 py-4">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">What Ploy did</h3>
      <div className="grid gap-3 md:grid-cols-3">
        {hold && (
          <Card
            title="1. Payee blocked"
            status={hold.status === "held" ? <Chip tone="scam">Held</Chip> : <Chip>Released</Chip>}
            why={hold.reason}
          >
            <div className="text-xl font-bold text-red-700 break-all">{hold.payeeHandle}</div>
            <p className="text-neutral-600">Any payment from Maria to this account is stopped, whatever number calls next.</p>
            {hold.status === "held" && (
              <button
                disabled={!!busy}
                onClick={() => run("release", async () => dispatch({ type: "hold", hold: await api.releaseHold(hold.id) }))}
                className="mt-2 rounded-md border border-neutral-300 px-3 py-1.5 font-medium hover:bg-neutral-50 disabled:opacity-60"
              >
                {busy === "release" ? "Releasing…" : "Release hold"}
              </button>
            )}
          </Card>
        )}
        {report && (
          <Card
            title="2. Fraud report"
            status={report.status === "draft" ? <Chip>Waiting for Maria</Chip> : <Chip tone="dark">Approved</Chip>}
            why="Reporting can't be undone, so it waits for Maria's approval. Approving sends nothing anywhere."
          >
            <button onClick={() => setOpen(!open)} className="text-blue-700 underline">
              {open ? "Hide report" : "Show report"}
            </button>
            {open && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-neutral-50 p-2 text-xs">{report.body}</pre>}
            {report.status === "draft" && (
              <div>
                <button
                  disabled={!!busy}
                  onClick={() => run("approve", async () => dispatch({ type: "report", report: await api.approveReport(call.id) }))}
                  className="mt-2 rounded-md bg-neutral-900 px-3 py-1.5 font-medium text-white hover:bg-neutral-700 disabled:opacity-60"
                >
                  {busy === "approve" ? "Approving…" : "Approve"}
                </button>
              </div>
            )}
          </Card>
        )}
        {alert && (
          <Card title={hold || report ? "3. Maria told" : "Message for Maria"} why={alertWhy[alert.kind]}>
            <p className="text-lg">{alert.body}</p>
          </Card>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
