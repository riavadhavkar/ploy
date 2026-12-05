// The contract between slices. API shapes only: IDs are hex strings, dates are ISO strings.
// No server-only imports here: the web imports this package.

export type Channel = "mock" | "sms" | "voice";
export type Mode = "trusted" | "screening" | "bait" | "message_taken";
export type Speaker = "caller" | "assistant" | "persona"; // assistant = Ploy screening, persona = Ploy as Maria

export type Contact = { id: string; name: string; phone: string; relation: string }; // phone normalized; every contact is trusted

export type Turn = { speaker: Speaker; text: string; at: string };

export type LinkedItem = {
  id: string;
  source: "call" | "report";
  from: string;
  at: string;
};

export type Outcome = "trusted_passed" | "message_taken" | "scam_baited" | "hung_up";

export type Call = {
  id: string;
  channel: Channel;
  from: string; // normalized phone, iMessage email, "mock:<label>" or "voice:web:<conversationId>"
  contactName?: string; // set when mode is "trusted"
  knownScamNumber: boolean; // true when this number was flagged on an earlier call; started in "bait"
  startedAt: string;
  endedAt?: string;
  lastTurnAt: string;
  mode: Mode;
  transcript: Turn[];
  analysis?: Extraction; // latest valid extraction
  scoreHistory: { score: number; at: string }[];
  maxScore: number; // highest scamScore so far; the meter shows this
  payeeHandle?: string; // latest raw handle from the extractor
  payeeKey?: string; // normalizePayee(payeeHandle)
  linked: LinkedItem[]; // prior calls and reports sharing this payee
  evidence: Evidence[];
  outcome?: Outcome;
  timeToRevealSec?: number; // seconds from startedAt until payeeKey was first set
};

export type Evidence = {
  claim: string;
  finding: string;
  sourceUrl: string;
  sourceTitle: string;
};

export type ScamReport = {
  // seeded "network" reports from other people; not created at runtime
  id: string;
  from: string;
  scamType: string;
  payeeHandle: string;
  payeeKey: string;
  reportedAt: string;
  source: "network";
};

export type HoldMethod = "cashapp" | "zelle" | "venmo" | "giftcard" | "crypto" | "wire" | "other";

export type PayeeHold = {
  id: string;
  method: HoldMethod;
  payeeHandle: string;
  payeeKey: string;
  status: "held" | "released";
  reason: string; // shown on the card's "Why" line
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

export type ScamType =
  | "bank_fraud_dept"
  | "irs_gov"
  | "tech_support"
  | "grandparent_bail"
  | "refund"
  | "romance"
  | "prize_lottery"
  | "none"
  | "unknown";

export type PaymentMethod = "cashapp" | "zelle" | "venmo" | "giftcard" | "crypto" | "wire" | "cash_courier" | "other";

export type RecommendedAction = "take_message" | "keep_screening" | "bait";

export type Extraction = {
  scamScore: number; // 0..1
  scamType: ScamType;
  reasons: string[]; // at most 4, each under 10 words, for a non-technical viewer
  claimsToVerify: string[]; // at most 2 per run
  callSummary: string; // one sentence: who called and why. Used for the message alert.
  extracted: {
    callerClaimedName?: string;
    claimedOrganization?: string;
    paymentMethod?: PaymentMethod;
    payeeHandle?: string; // cashtag, email, phone, wallet
    amount?: number; // dollars, plain number
    recipientName?: string; // name the money is going to
    urgencyPhrases: string[];
  };
  recommendedAction: RecommendedAction;
};

// ---- HTTP API shapes ----

export type CallBundle = { call: Call; report?: FraudReport; alert?: UserAlert; hold?: PayeeHold };
export type TurnRequest = { channel: Channel; from: string; text: string };
export type TurnResponse = { callId: string; replies: string[]; ended: boolean };
export type EndCallResponse = { ok: true; outcome: Outcome };
export type CashAppRequest = { payee: string; amount: number };
export type CashAppResponse = { status: "HELD" | "SENT"; reason?: string; holdId?: string };

// ---- Socket.IO events (server to dashboard) ----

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
