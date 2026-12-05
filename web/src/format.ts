import type { Call, Channel, Extraction, Mode } from "@ploy/shared";

export function formatFrom(from: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(from);
  if (m) return `(${m[1]}) ${m[2]}-${m[3]}`;
  if (from.startsWith("mock:")) return `Test caller (${from.slice(5)})`;
  if (from.startsWith("voice:")) return "Web voice call";
  return from;
}

export const channelLabel: Record<Channel, string> = { sms: "Text", mock: "Test line", voice: "Voice" };

export const modeLabel: Record<Mode, string> = {
  screening: "Assistant screening",
  bait: "Ploy as Maria",
  message_taken: "Message taken",
  trusted: "Contact: passed through",
};

export function statusBadge(call: Call): { label: string; tone: "live" | "scam" | "plain" } {
  if (!call.endedAt) return { label: "Live", tone: "live" };
  switch (call.outcome) {
    case "scam_baited":
      return { label: "Scam stopped", tone: "scam" };
    case "message_taken":
      return { label: "Message taken", tone: "plain" };
    case "trusted_passed":
      return { label: "Contact", tone: "plain" };
    default:
      return { label: "Hung up", tone: "plain" };
  }
}

export const scamTypeLabel: Record<Extraction["scamType"], string> = {
  bank_fraud_dept: "Fake bank fraud department",
  irs_gov: "Fake IRS or government agency",
  tech_support: "Fake tech support",
  grandparent_bail: "Family emergency or bail scam",
  refund: "Fake refund",
  romance: "Romance scam",
  prize_lottery: "Fake prize or lottery",
  none: "No scam detected",
  unknown: "Unclear so far",
};

export const paymentMethodLabel: Record<string, string> = {
  cashapp: "Cash App",
  zelle: "Zelle",
  venmo: "Venmo",
  giftcard: "Gift cards",
  crypto: "Crypto",
  wire: "Wire transfer",
  cash_courier: "Cash courier",
  other: "Other",
};

export const timeOfDay = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
export const dollars = (n: number | null | undefined) => (n == null ? "" : `$${n.toLocaleString("en-US")}`);

export function mmss(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
