import type { Call, Mode, Speaker } from "./types";

export const SCAM_THRESHOLD = 80;
export const THESIS = "Block the payee, not the number.";

export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (local.length !== 10) return raw;
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function secondsSince(startIso: string, at: string | number): number {
  const end = typeof at === "number" ? at : Date.parse(at);
  return (end - Date.parse(startIso)) / 1000;
}

export function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatWhen(iso: string, nowMs: number): string {
  const d = new Date(iso);
  const now = new Date(nowMs);
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const yesterday = new Date(nowMs - 86_400_000);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return formatDay(iso);
}

export const MODE_LABEL: Record<Mode, string> = {
  trusted: "Contact: passed through",
  screening: "Assistant screening",
  bait: "Ploy as Maria",
  message_taken: "Message taken",
};

export const SPEAKER_LABEL: Record<Speaker, string> = {
  caller: "Caller",
  assistant: "Assistant",
  persona: "Ploy as Maria",
};

export type CallStatus = "live" | "message_taken" | "scam_stopped" | "contact" | "hung_up";

export const STATUS_LABEL: Record<CallStatus, string> = {
  live: "Live",
  message_taken: "Message taken",
  scam_stopped: "Scam stopped",
  contact: "Contact",
  hung_up: "Hung up",
};

export function callStatus(call: Call): CallStatus {
  if (!call.endedAt) return "live";
  switch (call.outcome) {
    case "scam_baited":
      return "scam_stopped";
    case "message_taken":
      return "message_taken";
    case "trusted_passed":
      return "contact";
    default:
      return "hung_up";
  }
}

export function callerLabel(call: Call): string {
  return call.contactName ?? formatPhone(call.from);
}

export function currentGoal(call: Call): string | undefined {
  for (let i = call.thoughts.length - 1; i >= 0; i--) {
    const t = call.thoughts[i];
    if (t.kind === "goal") return t.text.replace(/^Next:\s*/i, "");
  }
  return undefined;
}

export function splitArrow(text: string): [string, string | undefined] {
  const idx = text.indexOf(" → ");
  if (idx === -1) return [text, undefined];
  return [text.slice(0, idx), text.slice(idx + 3)];
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
