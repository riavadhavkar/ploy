// TEMPORARY mirror of the design doc's types until slice A pushes packages/shared.
// Delete this file and import from packages/shared once it lands.

export type Channel = "mock" | "sms" | "voice";
export type Mode = "trusted" | "screening" | "bait" | "message_taken";
export type Speaker = "caller" | "assistant" | "persona"; // assistant = Ploy screening, persona = Ploy as Maria

export type Contact = { id: string; name: string; phone: string; relation: string };

export type Turn = { speaker: Speaker; text: string; at: string };

export type LinkedItem = {
  id: string;
  source: "call" | "report";
  from: string;
  at: string;
};

export type Call = {
  id: string;
  channel: Channel;
  from: string;
  contactName?: string;
  knownScamNumber: boolean;
  startedAt: string;
  endedAt?: string;
  lastTurnAt: string;
  mode: Mode;
  transcript: Turn[];
  analysis?: Extraction;
  scoreHistory: { score: number; at: string }[];
  maxScore: number;
  payeeHandle?: string;
  payeeKey?: string;
  linked: LinkedItem[];
  evidence: Evidence[];
  outcome?: "trusted_passed" | "message_taken" | "scam_baited" | "hung_up";
  timeToRevealSec?: number;
};

export type Evidence = {
  claim: string;
  finding: string;
  sourceUrl: string;
  sourceTitle: string;
};

export type ScamReport = {
  id: string;
  from: string;
  scamType: string;
  payeeHandle: string;
  payeeKey: string;
  reportedAt: string;
  source: "network";
};

export type PayeeHold = {
  id: string;
  method: "cashapp" | "zelle" | "venmo" | "giftcard" | "crypto" | "wire" | "other";
  payeeHandle: string;
  payeeKey: string;
  status: "held" | "released";
  reason: string;
  callId: string;
  createdAt: string;
  releasedAt?: string;
};

export type FraudReport = {
  id: string;
  callId: string;
  status: "draft" | "approved";
  body: string;
  createdAt: string;
  approvedAt?: string;
};

export type UserAlert = {
  id: string;
  callId: string;
  kind: "scam_blocked" | "message" | "scam_no_payee";
  body: string;
  createdAt: string;
};

export type Transaction = {
  id: string;
  payee: string;
  amount: number;
  method: string;
  status: "SENT" | "HELD";
  holdId?: string;
  at: string;
};

export type Extraction = {
  scamScore: number;
  scamType:
    | "bank_fraud_dept"
    | "irs_gov"
    | "tech_support"
    | "grandparent_bail"
    | "refund"
    | "romance"
    | "prize_lottery"
    | "none"
    | "unknown";
  reasons: string[];
  claimsToVerify: string[];
  callSummary: string;
  extracted: {
    callerClaimedName?: string;
    claimedOrganization?: string;
    paymentMethod?: "cashapp" | "zelle" | "venmo" | "giftcard" | "crypto" | "wire" | "cash_courier" | "other";
    payeeHandle?: string;
    amount?: number;
    recipientName?: string;
    urgencyPhrases: string[];
  };
  recommendedAction: "take_message" | "keep_screening" | "bait";
};

// ---- HTTP API shapes ("HTTP API" table) ----

export type Outcome = NonNullable<Call["outcome"]>;
export type CallBundle = { call: Call; report?: FraudReport; alert?: UserAlert; hold?: PayeeHold };
export type TurnRequest = { channel: Channel; from: string; text: string };
export type TurnResponse = { callId: string; replies: string[]; ended: boolean };
export type EndCallResponse = { ok: true; outcome: Outcome };
export type CashAppResponse = { status: "HELD" | "SENT"; reason?: string; holdId?: string };

// ---- Socket.IO events ("Socket.IO events" table) ----

export type ServerEvents = {
  "call:started": { callId: string; channel: Channel; from: string; mode: Mode; contactName?: string; knownScamNumber: boolean };
  "turn:new": { callId: string; turn: Turn };
  "agent:typing": { callId: string; typing: boolean };
  "analysis:update": { callId: string; analysis: Extraction; mode: Mode; maxScore: number; timeToRevealSec?: number };
  "evidence:new": { callId: string; evidence: Evidence };
  "payee:linked": { callId: string; payeeHandle: string; payeeKey: string; linked: LinkedItem[] };
  "call:ended": { callId: string; outcome: Outcome; hold?: PayeeHold; report?: FraudReport; alert?: UserAlert };
  "demo:reset": Record<string, never>;
};
export type EventName = keyof ServerEvents;
export const EVENT_NAMES: EventName[] = [
  "call:started",
  "turn:new",
  "agent:typing",
  "analysis:update",
  "evidence:new",
  "payee:linked",
  "call:ended",
  "demo:reset",
];
