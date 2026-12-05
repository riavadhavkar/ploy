// One plain-language line saying what is happening on the call right now, plus the steps of the call so far.
import type { CallBundle } from "@ploy/shared";

type Tone = "neutral" | "info" | "danger" | "safe";
type Status = { tone: Tone; title: string; detail: string };

const toneClass: Record<Tone, string> = {
  neutral: "border-neutral-300 bg-neutral-50 text-neutral-900",
  info: "border-sky-300 bg-sky-50 text-sky-950",
  danger: "border-red-300 bg-red-50 text-red-950",
  safe: "border-emerald-300 bg-emerald-50 text-emerald-950",
};
const dotClass: Record<Tone, string> = {
  neutral: "bg-neutral-500",
  info: "bg-sky-600",
  danger: "bg-red-600",
  safe: "bg-emerald-600",
};

export function callStatus({ call, hold }: CallBundle): Status {
  const live = !call.endedAt;
  const payee = call.payeeHandle;
  if (call.mode === "trusted")
    return { tone: "safe", title: `${call.contactName ?? "Saved contact"}: put straight through`, detail: "This number is in Maria's contacts, so ploy stays out of the call." };
  if (call.mode === "message_taken")
    return { tone: "safe", title: "Looks legitimate: message taken", detail: "The assistant took a message for Maria. Nothing suspicious was asked for." };
  if (call.mode === "bait") {
    if (!live && hold)
      return { tone: "danger", title: "Scam stopped", detail: `Payments to ${hold.payeeHandle} are held and a fraud report is drafted for Maria to approve.` };
    if (payee)
      return { tone: "danger", title: `Got it: they want the money sent to ${payee}`, detail: live ? "ploy keeps the scammer talking while the payee is flagged." : "The call is over. Payments to this payee will be held." };
    if (call.knownScamNumber && live)
      return { tone: "danger", title: "Known scam number: ploy answered as Maria", detail: "This number was caught scamming before, so it skipped the assistant. ploy is finding out where they want the money sent." };
    return {
      tone: "danger",
      title: live ? "Scam detected: ploy is now talking as Maria" : "Scam call ended before a payee was named",
      detail: live ? "Maria never picks up. ploy plays along to find out where they want the money sent." : "Maria gets an alert about the attempt.",
    };
  }
  if (!live) return { tone: "neutral", title: "Caller hung up", detail: "The call ended during screening." };
  return { tone: "info", title: "Maria's assistant is screening the call", detail: "ploy listens for scam signs while it asks who is calling and why." };
}

type Step = { label: string; state: "done" | "now" | "todo" };

function steps({ call, hold }: CallBundle): Step[] | null {
  if (call.mode === "trusted") return null;
  const live = !call.endedAt;
  const s = (done: boolean, now: boolean): Step["state"] => (done ? "done" : now ? "now" : "todo");
  if (call.mode === "message_taken")
    return [
      { label: "Screened", state: "done" },
      { label: "Message taken", state: "done" },
    ];
  const bait = call.mode === "bait";
  const payee = !!call.payeeHandle;
  const stopped = !live && !!hold;
  return [
    { label: call.knownScamNumber ? "Known number" : "Screening", state: s(bait || !live, live && !bait) },
    { label: "Scam detected", state: s(bait && (payee || !live), bait && live && !payee) },
    { label: "Payee found", state: s(payee && (stopped || !live), payee && live) },
    { label: "Payee held", state: s(stopped, false) },
  ];
}

export function CallProgress({ bundle }: { bundle: CallBundle }) {
  const st = callStatus(bundle);
  const list = steps(bundle);
  const live = !bundle.call.endedAt;
  return (
    <div className={`mx-6 mt-4 rounded-lg border px-4 py-3 ${toneClass[st.tone]}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-2 inline-block h-3 w-3 shrink-0 rounded-full ${dotClass[st.tone]} ${live ? "animate-pulse" : ""}`} />
        <div>
          <div className="text-xl font-bold leading-snug">{st.title}</div>
          <div className="text-base opacity-80">{st.detail}</div>
        </div>
      </div>
      {list && (
        <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {list.map((step, i) => (
            <li key={step.label} className="flex items-center gap-2">
              {i > 0 && <span className="h-px w-6 bg-current opacity-30" />}
              <span
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                  step.state === "done"
                    ? "bg-white/70 text-neutral-900"
                    : step.state === "now"
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-500"
                }`}
              >
                {step.state === "done" ? "✓" : step.state === "now" ? "●" : "○"} {step.label}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
