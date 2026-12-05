// Fraud report and user alert text. Templates only (no LLM), so result cards appear instantly.
// Missing fields are left out rather than printed as "undefined".
import type { HoldMethod, PaymentMethod, ScamType } from "@ploy/shared";
import type { CallDoc } from "../db";

export const SCAM_TYPE_LABEL: Record<ScamType, string> = {
  bank_fraud_dept: "fake bank fraud call",
  irs_gov: "fake IRS or government call",
  tech_support: "fake tech support call",
  grandparent_bail: "fake family emergency call",
  refund: "fake refund call",
  romance: "romance scam",
  prize_lottery: "fake prize call",
  none: "suspicious call",
  unknown: "suspicious call",
};

const METHOD_TARGET: Record<HoldMethod, string> = {
  cashapp: "a cashtag",
  zelle: "a Zelle account",
  venmo: "a Venmo account",
  giftcard: "gift cards",
  crypto: "a crypto wallet",
  wire: "a wire account",
  other: "an account",
};

export function holdMethod(method: PaymentMethod | undefined, payeeKey: string): HoldMethod {
  if (method === "cash_courier") return "other";
  if (method) return method;
  if (payeeKey.startsWith("cashtag:")) return "cashapp";
  return "other";
}

export function holdReason(call: CallDoc, method: HoldMethod): string {
  const type = SCAM_TYPE_LABEL[call.analysis?.scamType ?? "unknown"];
  return `Score ${call.maxScore.toFixed(2)}: ${type}, asked to move money to ${METHOD_TARGET[method]}`;
}

function money(n?: number | null) {
  return n == null ? undefined : `$${n.toLocaleString("en-US")}`;
}

function lines(entries: [string, string | undefined][]) {
  return entries.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
}

export function fraudReportBody(call: CallDoc): string {
  const a = call.analysis;
  const ex = a?.extracted;
  const out = [
    "Draft fraud report (not sent)",
    "",
    ...lines([
      ["Date and time", call.startedAt.toLocaleString("en-US", { timeZone: "America/New_York" })],
      ["Caller number", call.from],
      ["Claimed name", ex?.callerClaimedName],
      ["Claimed organization", ex?.claimedOrganization],
      ["Scam type", a ? SCAM_TYPE_LABEL[a.scamType] : undefined],
      ["Payment method", ex?.paymentMethod],
      ["Payee", call.payeeHandle],
      ["Amount requested", money(ex?.amount)],
    ]),
  ];
  if (a?.reasons.length) out.push("", "Why Ploy flagged it:", ...a.reasons.map((r) => `- ${r}`));
  if (call.evidence.length) {
    out.push("", "Evidence:", ...call.evidence.map((e) => `- ${e.finding} (${e.sourceTitle}: ${e.sourceUrl})`));
  }
  if (call.linked.length) out.push("", `Payee seen in ${call.linked.length} earlier reports from different numbers.`);
  const LABEL = { caller: "Caller", assistant: "Assistant", persona: "Ploy as Maria" } as const;
  out.push("", "Last lines of the call:", ...call.transcript.slice(-6).map((t) => `${LABEL[t.speaker]}: ${t.text}`));
  return out.join("\n");
}

export function scamBlockedAlert(call: CallDoc): string {
  const ex = call.analysis?.extracted;
  const org = ex?.claimedOrganization ? ` pretending to be ${ex.claimedOrganization}` : "";
  const amount = money(ex?.amount);
  const ask = call.payeeHandle ? ` They asked you to send ${amount ? `${amount} ` : "money "}to ${call.payeeHandle}.` : "";
  return `Ploy stopped a scam call from ${call.from}${org}.${ask} Payments to that account are now on hold. A fraud report is ready for you to review.`;
}

const METHOD_PHRASE: Record<PaymentMethod, string> = {
  cashapp: "by Cash App",
  zelle: "by Zelle",
  venmo: "by Venmo",
  giftcard: "in gift cards",
  crypto: "in crypto",
  wire: "by wire transfer",
  cash_courier: "in cash to a courier",
  other: "",
};

export function scamNoPayeeAlert(call: CallDoc): string {
  const ex = call.analysis?.extracted;
  const org = ex?.claimedOrganization ? ` pretending to be ${ex.claimedOrganization}` : "";
  const amount = money(ex?.amount);
  const how = ex?.paymentMethod ? METHOD_PHRASE[ex.paymentMethod] : "";
  const ask =
    amount || how
      ? ` They asked you to pay ${[amount, how].filter(Boolean).join(" ")}. Nothing was sent.`
      : " Nothing was sent or shared.";
  return `Ploy stopped a scam call from ${call.from}${org}.${ask} A fraud report is ready for you to review.`;
}

export function messageAlert(call: CallDoc): string {
  return `Message: ${call.analysis?.callSummary ?? "a caller left no details."}`;
}
