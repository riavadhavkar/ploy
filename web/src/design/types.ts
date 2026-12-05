export type Speaker = "caller" | "assistant" | "persona";
export type Mode = "trusted" | "screening" | "bait" | "message_taken";
export type Outcome = "trusted_passed" | "message_taken" | "scam_baited" | "hung_up";

export type Turn = { speaker: Speaker; text: string; at: string };

export type ThoughtKind = "signal" | "assessment" | "decision" | "goal" | "check" | "discovery" | "match" | "action";
export type Thought = { at: string; kind: ThoughtKind; text: string; detail?: string; sourceUrl?: string };

export type LinkedItem = { id: string; source: "call" | "report"; from: string; at: string };
export type Evidence = { claim: string; finding: string; sourceUrl: string; sourceTitle: string };

export type Extracted = {
  callerClaimedName?: string;
  claimedOrganization?: string;
  paymentMethod?: string;
  payeeHandle?: string;
  amount?: number;
  recipientName?: string;
  urgencyPhrases: string[];
};

export type Analysis = { scamScore: number; scamType: string; reasons: string[]; extracted: Extracted };

export type Call = {
  id: string;
  channel: "voice" | "sms" | "mock";
  from: string;
  contactName?: string;
  knownScamNumber: boolean;
  startedAt: string;
  endedAt?: string;
  mode: Mode;
  transcript: Turn[];
  thoughts: Thought[];
  maxScore: number;
  payeeHandle?: string;
  timeToRevealSec?: number;
  linked: LinkedItem[];
  evidence: Evidence[];
  outcome?: Outcome;
  analysis?: Analysis;
};

export type HoldResult = { payeeHandle: string; status: "held" | "released"; why: string };
export type ReportResult = { status: "draft" | "approved"; summary: string; why: string };
export type AlertResult = { body: string; why: string };
export type CallResults = { hold?: HoldResult; report?: ReportResult; alert?: AlertResult };

export type CashTestResult = { status: "HELD" | "SENT"; payee: string; amount: number; attempt: number };

export type LiveCaption = { speaker: Speaker; text: string; done: boolean };

export type DashboardState = {
  calls: Call[];
  selectedCallId?: string;
  nowMs: number;
  speaking: Speaker | null;
  liveCaption?: LiveCaption;
  results: Record<string, CallResults>;
  cashTest?: CashTestResult;
};

export type DashboardActions = {
  onSelectCall: (callId: string) => void;
  onEndCall: (callId: string) => void;
  onReleaseHold: (callId: string) => void;
  onApproveReport: (callId: string) => void;
  onCashAppTest: (payee: string, amount: number) => void;
  onResetDemo: () => void;
};
