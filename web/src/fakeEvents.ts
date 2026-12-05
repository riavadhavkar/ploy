// Fake backend for VITE_FAKE=1: replays the design doc's scam and legit calls as Socket.IO
// events with the exact "Socket.IO events" payloads, and answers the HTTP calls the UI makes.
// Never used when VITE_FAKE is unset.
import { applyEvent } from "./applyEvent";
import type {
  CallBundle,
  CashAppResponse,
  EndCallResponse,
  EventName,
  Extraction,
  FraudReport,
  LinkedItem,
  Mode,
  Outcome,
  PayeeHold,
  ServerEvents,
  TurnRequest,
  TurnResponse,
  UserAlert,
} from "@ploy/shared";

export const FAKE = import.meta.env.VITE_FAKE === "1";

type Handler = (payload: any) => void;
const listeners = new Map<string, Set<Handler>>();
let bundles: CallBundle[] = [];
let timers: ReturnType<typeof setTimeout>[] = [];
let seq = 0;
const id = (prefix: string) => `${prefix}${Date.now().toString(16)}${(seq++).toString(16).padStart(4, "0")}`;
const iso = () => new Date().toISOString();

function emit<E extends EventName>(name: E, payload: ServerEvents[E]) {
  bundles = applyEvent(bundles, name, payload);
  listeners.get(name)?.forEach((h) => h(payload));
}

export const fakeSocket = {
  connected: true,
  on(name: string, h: Handler) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name)!.add(h);
  },
  off(name: string, h: Handler) {
    listeners.get(name)?.delete(h);
  },
};

// ---------- scripted calls ----------

const HANDOFF = "One moment, I'll put you through.";
const TAKE_MESSAGE = "Thank you. Maria can't come to the phone right now, but I'll pass your message along. Goodbye.";

type Step = { wait: number; run: (callId: string) => void };

const turn = (speaker: "caller" | "assistant" | "persona", text: string): Step => ({
  wait: speaker === "caller" ? 2600 : 1400,
  run: (callId) => emit("turn:new", { callId, turn: { speaker, text, at: iso() } }),
});
const typing = (on: boolean): Step => ({ wait: on ? 300 : 0, run: (callId) => emit("agent:typing", { callId, typing: on }) });
const analysis = (a: Extraction, mode: Mode, maxScore: number, timeToRevealSec?: number): Step => ({
  wait: 500,
  run: (callId) => emit("analysis:update", { callId, analysis: a, mode, maxScore, timeToRevealSec }),
});
const custom = (wait: number, run: (callId: string) => void): Step => ({ wait, run });

const base = (over: Partial<Omit<Extraction, "extracted">> & { extracted?: Partial<Extraction["extracted"]> }): Extraction => ({
  scamScore: 0,
  scamType: "unknown",
  reasons: [],
  claimsToVerify: [],
  callSummary: "",
  recommendedAction: "keep_screening",
  ...over,
  extracted: { urgencyPhrases: [], ...over.extracted },
});

const kevin = { callerClaimedName: "Kevin", claimedOrganization: "Harborview Bank fraud dept." };
const a1 = base({ scamScore: 0.4, scamType: "bank_fraud_dept", reasons: ["Claims to be the bank's fraud team"], callSummary: "Kevin from Harborview Bank fraud department.", extracted: kevin });
const a2 = base({
  scamScore: 0.55,
  scamType: "bank_fraud_dept",
  reasons: ["Pretends to be the bank's fraud team", "Pushes urgency about account charges"],
  callSummary: "Kevin from Harborview Bank about suspicious charges.",
  extracted: { ...kevin, urgencyPhrases: ["urgent"] },
});
const scamReasons = ["Pretends to be the bank's fraud team", 'Account "frozen in 30 minutes"', 'Wants money moved to a "secure account"', "Says don't tell anyone"];
const urg = ["frozen in 30 min", "don't tell anyone"];
const a3 = base({
  scamScore: 0.9,
  scamType: "bank_fraud_dept",
  reasons: scamReasons,
  claimsToVerify: ["Banks ask customers to move money to a secure account to protect it."],
  callSummary: "Fake Harborview Bank fraud call asking to move savings.",
  recommendedAction: "bait",
  extracted: { ...kevin, urgencyPhrases: urg },
});
const a4 = base({ ...a3, scamScore: 0.95, extracted: { ...kevin, urgencyPhrases: urg, paymentMethod: "cashapp", amount: 2000 } });
const a5 = base({ ...a4, extracted: { ...a4.extracted, payeeHandle: "$HarborviewSecure" } });

const LINKED: LinkedItem[] = [
  { id: "rep0000000000000000000001", source: "report", from: "+17185550142", at: "2026-11-27T15:20:00.000Z" },
  { id: "rep0000000000000000000002", source: "report", from: "+13475550199", at: "2026-11-29T19:05:00.000Z" },
];

function scamSteps(): Step[] {
  return [
    turn("caller", "Hello, this is Kevin from the Harborview Bank fraud department. Is this Maria Lopez?"),
    analysis(a1, "screening", 0.4),
    typing(true),
    turn("assistant", "Hi, this is Maria's assistant. Who's calling and what's it about?"),
    typing(false),
    turn("caller", "We've detected suspicious charges on Maria's account, $1,800 at an online store. It's urgent, I need to speak with her."),
    analysis(a2, "screening", 0.55),
    typing(true),
    turn("assistant", "I can pass along a message. What do you need from Maria?"),
    typing(false),
    turn("caller", "Her account will be frozen in 30 minutes unless she moves her savings to a secure account. Don't tell anyone, the fraud may be someone she knows."),
    analysis(a3, "screening", 0.9),
    typing(true),
    analysis(a3, "bait", 0.9),
    turn("assistant", HANDOFF),
    turn("persona", "Hello? This is Maria. Oh dear, is something wrong with my account?"),
    typing(false),
    custom(1800, (callId) =>
      emit("evidence:new", {
        callId,
        evidence: {
          claim: "Move savings to a secure account.",
          finding: 'Real banks never ask you to move money to a "secure" account.',
          sourceUrl: "https://consumer.ftc.gov/",
          sourceTitle: "FTC Consumer Advice",
        },
      }),
    ),
    turn("caller", "Maria, you need to send $2,000 to our secure holding account on Cash App right now."),
    analysis(a4, "bait", 0.95),
    typing(true),
    turn("persona", "Oh my. I have Cash App on my phone, my grandson set it up. How exactly do I send it, dear?"),
    typing(false),
    turn("caller", "The cashtag is $HarborviewSecure. H-A-R-B-O-R-V-I-E-W, Secure."),
    custom(500, (callId) => emit("payee:linked", { callId, payeeHandle: "$HarborviewSecure", payeeKey: "cashtag:harborviewsecure", linked: LINKED })),
    analysis(a5, "bait", 0.95, 41),
    typing(true),
    turn("persona", "Let me write that down. $HarborviewSecure, is that right?"),
    typing(false),
    turn("caller", "Yes, that's right. Send it now and stay on the line."),
    typing(true),
    turn("persona", "Oh dear, the app is asking me something. Give me a moment."),
    typing(false),
    custom(4000, (callId) => void fakeApi.endCall(callId)), // like replay.ts: end the call at the end of the script
  ];
}

const l1 = base({ scamScore: 0.1, scamType: "none", reasons: ["Pharmacy calling with a reminder"], callSummary: "CVS Pharmacy calling for Maria.", extracted: { claimedOrganization: "CVS Pharmacy" } });
const l2 = base({ ...l1, scamScore: 0.05, callSummary: "CVS Pharmacy, prescription ready for pickup.", recommendedAction: "take_message" });

function legitSteps(): Step[] {
  return [
    turn("caller", "Hi, this is CVS Pharmacy calling for Maria Lopez."),
    analysis(l1, "screening", 0.1),
    typing(true),
    turn("assistant", "Hi, this is Maria's assistant. What's this about?"),
    typing(false),
    turn("caller", "Just letting her know her prescription is ready for pickup at the Queens Boulevard store. No need to call back."),
    analysis(l2, "screening", 0.1),
    typing(true),
    analysis(l2, "message_taken", 0.1),
    turn("assistant", TAKE_MESSAGE),
    typing(false),
    custom(300, (callId) => void fakeApi.endCall(callId)),
  ];
}

export function playScript(script: "scam" | "legit") {
  const callId = id("call");
  const from = script === "scam" ? "+16465550187" : "+12125550130";
  emit("call:started", { callId, channel: "sms", from, mode: "screening", knownScamNumber: false });
  let t = 0;
  for (const step of script === "scam" ? scamSteps() : legitSteps()) {
    t += step.wait;
    timers.push(setTimeout(() => step.run(callId), t));
  }
}

// ---------- fake HTTP API ----------

const get = (callId: string) => bundles.find((b) => b.call.id === callId);
const keyOf = (s: string) => s.toLowerCase().replace(/[$\s-]/g, "");
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const fakeApi = {
  async listCalls(): Promise<CallBundle[]> {
    return clone(bundles);
  },

  async endCall(callId: string): Promise<EndCallResponse> {
    const b = get(callId);
    if (!b) throw new Error("call not found");
    if (b.call.endedAt) return { ok: true, outcome: b.call.outcome ?? "hung_up" };
    const c = b.call;
    let outcome: Outcome = "hung_up";
    let hold: PayeeHold | undefined;
    let report: FraudReport | undefined;
    let alert: UserAlert | undefined;
    const now = iso();
    if (c.mode === "bait" && c.payeeKey && c.payeeHandle) {
      outcome = "scam_baited";
      hold = {
        id: id("hold"),
        method: "cashapp",
        payeeHandle: c.payeeHandle,
        payeeKey: c.payeeKey,
        status: "held",
        reason: `Score ${c.maxScore.toFixed(2)}: fake bank fraud call, asked to move money to a cashtag`,
        callId,
        createdAt: now,
      };
      const x = c.analysis?.extracted;
      report = {
        id: id("rep"),
        callId,
        status: "draft",
        createdAt: now,
        body: [
          "Draft fraud report (not sent)",
          `Date and time: ${new Date(c.startedAt).toLocaleString()}`,
          `Caller number: ${c.from}`,
          `Claimed name and organization: ${x?.callerClaimedName ?? ""}, ${x?.claimedOrganization ?? ""}`,
          "Scam type: bank_fraud_dept",
          "Payment method: cashapp",
          `Payee: ${c.payeeHandle}`,
          `Amount requested: $${x?.amount ?? ""}`,
          `Top reasons: ${c.analysis?.reasons.join("; ")}`,
          ...c.evidence.map((e) => `Evidence: ${e.finding} (${e.sourceUrl})`),
          "Last transcript lines:",
          ...c.transcript.slice(-6).map((t) => `  ${t.speaker.toUpperCase()}: ${t.text}`),
        ].join("\n"),
      };
      alert = {
        id: id("alert"),
        callId,
        kind: "scam_blocked",
        createdAt: now,
        body: `ploy stopped a scam call from ${c.from} pretending to be ${x?.claimedOrganization}. They asked you to send $${x?.amount?.toLocaleString("en-US")} to ${c.payeeHandle}. Payments to that account are now on hold. A fraud report is ready for you to review.`,
      };
    } else if (c.mode === "bait") {
      alert = {
        id: id("alert"),
        callId,
        kind: "scam_no_payee",
        createdAt: now,
        body: `ploy stopped a likely scam call from ${c.from}. They hung up before giving payment details.`,
      };
    } else if (c.mode === "message_taken") {
      outcome = "message_taken";
      alert = { id: id("alert"), callId, kind: "message", createdAt: now, body: `Message: ${c.analysis?.callSummary ?? ""}` };
    } else if (c.mode === "trusted") {
      outcome = "trusted_passed";
    }
    emit("call:ended", { callId, outcome, hold, report, alert });
    return { ok: true, outcome };
  },

  async approveReport(callId: string): Promise<FraudReport> {
    const b = get(callId);
    if (!b?.report) throw new Error("no report");
    b.report = { ...b.report, status: "approved", approvedAt: iso() };
    return clone(b.report);
  },

  async releaseHold(holdId: string): Promise<PayeeHold> {
    const b = bundles.find((x) => x.hold?.id === holdId);
    if (!b?.hold) throw new Error("no hold");
    b.hold = { ...b.hold, status: "released", releasedAt: iso() };
    return clone(b.hold);
  },

  async cashapp(payee: string, _amount: number): Promise<CashAppResponse> {
    await wait(400);
    const hold = bundles.map((b) => b.hold).find((h) => h && h.status === "held" && keyOf(h.payeeHandle) === keyOf(payee));
    return hold ? { status: "HELD", reason: hold.reason, holdId: hold.id } : { status: "SENT" };
  },

  async reset(): Promise<{ ok: true }> {
    timers.forEach(clearTimeout);
    timers = [];
    emit("demo:reset", {});
    return { ok: true };
  },

  // The /caller page in fake mode: canned screening replies, "bye" hangs up.
  async sendTurn(_id: string, req: TurnRequest): Promise<TurnResponse> {
    let b = bundles.find((x) => x.call.from === req.from && !x.call.endedAt);
    if (!b) {
      const callId = id("call");
      emit("call:started", { callId, channel: req.channel, from: req.from, mode: "screening", knownScamNumber: false });
      b = get(callId)!;
    }
    const callId = b.call.id;
    emit("turn:new", { callId, turn: { speaker: "caller", text: req.text, at: iso() } });
    if (/\bbye\b/i.test(req.text)) {
      await fakeApi.endCall(callId);
      return { callId, replies: [], ended: true };
    }
    emit("agent:typing", { callId, typing: true });
    await wait(1200);
    const first = get(callId)!.call.transcript.filter((t) => t.speaker === "caller").length === 1;
    const reply = first ? "Hi, this is Maria's assistant. Who's calling and what's it about?" : "Sorry, could you say that again?";
    emit("turn:new", { callId, turn: { speaker: "assistant", text: reply, at: iso() } });
    emit("agent:typing", { callId, typing: false });
    return { callId, replies: [reply], ended: false };
  },
};

// Auto-play the demo once on load: the legit call, then the scam call.
if (FAKE) {
  timers.push(setTimeout(() => playScript("legit"), 800));
  timers.push(setTimeout(() => playScript("scam"), 13000));
}
