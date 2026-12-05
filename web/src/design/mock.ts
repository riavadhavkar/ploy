import type { Analysis, Call, CallResults, Evidence, Extracted, LinkedItem, Mode, Outcome, Speaker, Thought } from "./types";

type Step = {
  t: number;
  turn?: [Speaker, string];
  thought?: Omit<Thought, "at">;
  score?: number;
  scamType?: string;
  reason?: string;
  extract?: Omit<Partial<Extracted>, "urgencyPhrases">;
  urgency?: string;
  mode?: Mode;
  payee?: string;
  linked?: boolean;
  evidence?: Evidence;
};

type Script = {
  id: string;
  from: string;
  contactName?: string;
  knownScamNumber: boolean;
  initialMode?: Mode;
  steps: Step[];
  end?: { t: number; outcome: Outcome; mode?: Mode };
  noAnalysis?: boolean;
};

const DAY = 86_400_000;
const FTC_URL = "https://consumer.ftc.gov/articles/how-avoid-imposter-scams";

export const SCAM_CALL_ID = "call-scam";
export const CVS_CALL_ID = "call-cvs";
export const SCAM_PAYEE = "$HarborviewSecure";
export const NORMAL_PAYEE = "$RosasFlowersQNS";
export const SCAM_AMOUNT = 2000;

export const LIVE_CAPTION_START = 55;
export const LIVE_CAPTION_TEXT = "All right, dear, I'm opening it now. Do I put the little dollar sign first, then Harborview?";
export const SCAM_END_SEC = 68;

const SCAM_LIVE_STEPS: Step[] = [
  { t: 0, score: 3, thought: { kind: "decision", text: "Unknown number, not in Maria's contacts → answering as her assistant" } },
  {
    t: 2,
    turn: ["caller", "Hello, this is Kevin from the Harborview Bank fraud department. Is this Maria Lopez?"],
    extract: { callerClaimedName: "Kevin", claimedOrganization: "Harborview Bank, fraud dept." },
  },
  {
    t: 4,
    thought: { kind: "signal", text: "Heard 'Harborview Bank fraud department' → claims to be her bank" },
    reason: "Says he is her bank's fraud team",
  },
  { t: 5, score: 18, thought: { kind: "assessment", text: "Scam score 3 → 18", detail: "Banks do call. Watching for pressure or a money request." } },
  { t: 7, turn: ["assistant", "Hi, this is Maria's assistant. Who's calling and what's it about?"] },
  { t: 8, thought: { kind: "goal", text: "Next: find out what the caller wants" } },
  { t: 10, turn: ["caller", "We've detected suspicious charges on Maria's account, $1,800 at an online store. It's urgent, I need to speak with her."] },
  { t: 12, thought: { kind: "signal", text: "Heard '$1,800 at an online store' → scary charge, no details" }, urgency: "It's urgent" },
  { t: 13, score: 42, scamType: "Bank impersonation", thought: { kind: "assessment", text: "Scam score 18 → 42" } },
  {
    t: 15,
    turn: [
      "caller",
      "Her account will be frozen in 30 minutes unless she moves her savings to a secure account. Don't tell anyone, the fraud may be someone she knows.",
    ],
  },
  {
    t: 17,
    thought: { kind: "signal", text: "Heard 'frozen in 30 minutes' → urgency" },
    urgency: "frozen in 30 minutes",
    reason: "Deadline pressure: 'frozen in 30 minutes'",
  },
  {
    t: 18,
    thought: { kind: "signal", text: "Heard 'Don't tell anyone' → cutting her off from family" },
    urgency: "Don't tell anyone",
  },
  {
    t: 19,
    thought: {
      kind: "check",
      text: "Searching the web: do banks ask you to move money to a secure account?",
      detail: "No. The FTC says only scammers tell you to move money to protect it.",
      sourceUrl: FTC_URL,
    },
    reason: "Real banks never ask you to move money to a 'secure account'",
    evidence: {
      claim: "Her bank needs her to move savings to a secure account",
      finding: "Banks never ask this. Only scammers tell you to move money to keep it safe.",
      sourceUrl: FTC_URL,
      sourceTitle: "FTC Consumer Advice: imposter scams",
    },
  },
  { t: 21, score: 81, thought: { kind: "assessment", text: "Scam score 42 → 81" } },
  { t: 22, thought: { kind: "decision", text: "Score crossed 80 → putting caller through to Ploy as Maria" } },
  { t: 23, turn: ["assistant", "One moment, I'll put you through."], mode: "bait" },
  { t: 24, thought: { kind: "goal", text: "Next: get the payment method" } },
  { t: 26, turn: ["persona", "Hello? This is Maria. Oh dear, is something wrong with my account?"] },
  {
    t: 30,
    turn: ["caller", "Maria, you need to send $2,000 to our secure holding account on Cash App right now."],
    extract: { paymentMethod: "Cash App", amount: SCAM_AMOUNT },
    urgency: "right now",
  },
  {
    t: 32,
    thought: { kind: "signal", text: "Heard 'Cash App' and '$2,000' → payment method and amount" },
    reason: "Wants $2,000 sent by Cash App",
  },
  { t: 33, score: 88, thought: { kind: "assessment", text: "Scam score 81 → 88" } },
  { t: 34, thought: { kind: "goal", text: "Next: get the payee handle" } },
  { t: 35, turn: ["persona", "Cash App... my grandson put that on my phone. How exactly do I send it, dear?"] },
  {
    t: 41,
    turn: ["caller", "The cashtag is $HarborviewSecure. H-A-R-B-O-R-V-I-E-W, Secure."],
    payee: SCAM_PAYEE,
    extract: { payeeHandle: SCAM_PAYEE },
  },
  { t: 43, thought: { kind: "discovery", text: "Payee revealed: $HarborviewSecure (41s)" } },
  {
    t: 44,
    linked: true,
    thought: {
      kind: "match",
      text: "Payee seen in 2 earlier reports from different numbers",
      detail: "(718) 555-0142 and (347) 555-0199, last week",
    },
    reason: "Payee already named in 2 scam reports",
  },
  {
    t: 45,
    thought: { kind: "action", text: "Hold placed on $HarborviewSecure", detail: "Any payment from Maria to this payee is stopped. Reversible." },
  },
  { t: 46, score: 95, thought: { kind: "assessment", text: "Scam score 88 → 95" } },
  { t: 47, thought: { kind: "goal", text: "Next: confirm the payee" } },
  { t: 48, turn: ["persona", "Let me find my glasses. Was that Harborview, then Secure?"] },
  { t: 52, turn: ["caller", "Yes, that's right. Send it now and stay on the line."], urgency: "Send it now" },
];

const SCAM_END_STEPS: Step[] = [
  { t: LIVE_CAPTION_START, turn: ["persona", LIVE_CAPTION_TEXT] },
  { t: 60, turn: ["caller", "Yes, dollar sign first. Hurry, Maria, stay on the line."] },
  { t: 61, thought: { kind: "signal", text: "Caller spelled it twice → payee confirmed" } },
  { t: 62, thought: { kind: "decision", text: "Have the method, payee and amount → ending the call politely" } },
  { t: 63, turn: ["persona", "Oh, my kettle is whistling. I'll have to call you back, dear. Goodbye now."] },
  { t: 66, thought: { kind: "action", text: "Fraud report drafted, waiting for Maria's approval" } },
  { t: 67, thought: { kind: "action", text: "Alert to Maria ready, in plain English" } },
];

const CVS_STEPS: Step[] = [
  { t: 0, score: 2, thought: { kind: "decision", text: "Unknown number, not in Maria's contacts → answering as her assistant" } },
  {
    t: 2,
    turn: ["caller", "Hi, this is Dana from CVS Pharmacy on Northern Boulevard. I'm calling for Maria Lopez."],
    extract: { callerClaimedName: "Dana", claimedOrganization: "CVS Pharmacy, Northern Blvd" },
  },
  { t: 6, turn: ["assistant", "Hi, this is Maria's assistant. What's the call about?"] },
  { t: 7, thought: { kind: "signal", text: "Heard 'CVS Pharmacy' → her local pharmacy" }, reason: "Her local pharmacy, routine reminder" },
  { t: 8, score: 6, scamType: "Not a scam: pharmacy reminder", thought: { kind: "assessment", text: "Scam score 2 → 6" } },
  { t: 10, turn: ["caller", "Her prescription is ready for pickup. No rush, we'll hold it for seven days."] },
  {
    t: 12,
    thought: { kind: "signal", text: "Heard 'No rush' → no pressure, no money asked" },
    reason: "No money, codes or personal details asked",
  },
  { t: 13, score: 4, thought: { kind: "assessment", text: "Scam score 6 → 4" }, reason: "No pressure: 'No rush'" },
  { t: 14, thought: { kind: "decision", text: "Score stays low → taking a message for Maria" } },
  { t: 15, thought: { kind: "goal", text: "Next: get a callback number" } },
  { t: 16, turn: ["assistant", "Thanks, I'll pass that along. Is there a number she can call back?"] },
  { t: 20, turn: ["caller", "Sure, it's the store line, 212-555-0130. Have a good day."] },
  { t: 22, turn: ["assistant", "Got it. I'll let Maria know. Goodbye."] },
  { t: 24, thought: { kind: "action", text: "Message saved: prescription ready at CVS, pick up within 7 days" } },
];

function materialize(script: Script, startMs: number, elapsedSec: number, linkedItems: LinkedItem[]): Call {
  const at = (t: number) => new Date(startMs + t * 1000).toISOString();
  let mode: Mode = script.initialMode ?? "screening";
  let score = 0;
  let maxScore = 0;
  let scamType = "Not clear yet";
  const reasons: string[] = [];
  const extracted: Extracted = { urgencyPhrases: [] };
  const call: Call = {
    id: script.id,
    channel: "voice",
    from: script.from,
    contactName: script.contactName,
    knownScamNumber: script.knownScamNumber,
    startedAt: at(0),
    mode,
    transcript: [],
    thoughts: [],
    maxScore: 0,
    linked: [],
    evidence: [],
  };

  for (const step of script.steps) {
    if (step.t > elapsedSec) break;
    if (step.turn) call.transcript.push({ speaker: step.turn[0], text: step.turn[1], at: at(step.t) });
    if (step.thought) call.thoughts.push({ ...step.thought, at: at(step.t) });
    if (step.score !== undefined) {
      score = step.score;
      maxScore = Math.max(maxScore, score);
    }
    if (step.scamType) scamType = step.scamType;
    if (step.reason) reasons.push(step.reason);
    if (step.extract) Object.assign(extracted, step.extract);
    if (step.urgency) extracted.urgencyPhrases = [...extracted.urgencyPhrases, step.urgency];
    if (step.mode) mode = step.mode;
    if (step.payee) {
      call.payeeHandle = step.payee;
      call.timeToRevealSec = step.t;
    }
    if (step.linked) call.linked = linkedItems;
    if (step.evidence) call.evidence = [...call.evidence, step.evidence];
  }

  if (script.end && elapsedSec >= script.end.t) {
    call.endedAt = at(script.end.t);
    call.outcome = script.end.outcome;
    if (script.end.mode) mode = script.end.mode;
  }

  call.mode = mode;
  call.maxScore = maxScore;
  if (!script.noAnalysis) {
    const analysis: Analysis = { scamScore: score, scamType, reasons: reasons.slice(-4), extracted };
    call.analysis = analysis;
  }
  return call;
}

export function linkedReports(anchorMs: number): LinkedItem[] {
  return [
    { id: "report-0142", source: "report", from: "+17185550142", at: new Date(anchorMs - 8 * DAY).toISOString() },
    { id: "report-0199", source: "report", from: "+13475550199", at: new Date(anchorMs - 6 * DAY).toISOString() },
  ];
}

export function scamCall(startMs: number, elapsedSec: number, ended: boolean, anchorMs: number): Call {
  const script: Script = {
    id: SCAM_CALL_ID,
    from: "+16465550187",
    knownScamNumber: false,
    steps: ended ? [...SCAM_LIVE_STEPS, ...SCAM_END_STEPS] : SCAM_LIVE_STEPS,
    end: ended ? { t: SCAM_END_SEC, outcome: "scam_baited" } : undefined,
  };
  return materialize(script, startMs, elapsedSec, linkedReports(anchorMs));
}

export function cvsCall(anchorMs: number): Call {
  const startMs = anchorMs - 47 * 60_000;
  return materialize(
    { id: CVS_CALL_ID, from: "+12125550130", knownScamNumber: false, steps: CVS_STEPS, end: { t: 25, outcome: "message_taken", mode: "message_taken" } },
    startMs,
    Infinity,
    [],
  );
}

export function olderCalls(anchorMs: number): Call[] {
  return [
    materialize(
      {
        id: "call-sofia",
        from: "+19175550123",
        contactName: "Sofia (granddaughter)",
        knownScamNumber: false,
        initialMode: "trusted",
        noAnalysis: true,
        steps: [{ t: 0, thought: { kind: "decision", text: "Saved contact: Sofia (granddaughter) → passed straight to Maria, no screening" } }],
        end: { t: 1, outcome: "trusted_passed" },
      },
      anchorMs - 1 * DAY - 3 * 3_600_000,
      Infinity,
      [],
    ),
    materialize(
      {
        id: "call-0114",
        from: "+19295550114",
        knownScamNumber: false,
        steps: [
          { t: 0, score: 3, thought: { kind: "decision", text: "Unknown number, not in Maria's contacts → answering as her assistant" } },
          { t: 1, turn: ["assistant", "Hi, this is Maria's assistant. Who's calling and what's it about?"] },
          { t: 6, thought: { kind: "signal", text: "Silence, then the caller hung up → likely a robocall" } },
          { t: 7, score: 12, thought: { kind: "assessment", text: "Scam score 3 → 12" }, scamType: "Possible robocall", reason: "Hung up without speaking" },
        ],
        end: { t: 8, outcome: "hung_up" },
      },
      anchorMs - 1 * DAY - 6 * 3_600_000,
      Infinity,
      [],
    ),
    materialize(
      {
        id: "call-0199",
        from: "+13475550199",
        knownScamNumber: true,
        steps: [
          { t: 0, score: 60, thought: { kind: "match", text: "Number matches an earlier scam report → screening carefully" }, scamType: "Known scam number", reason: "Number is in a scam report" },
          { t: 1, turn: ["assistant", "Hi, this is Maria's assistant. Who's calling and what's it about?"] },
          { t: 4, turn: ["caller", "Uh, wrong number."] },
          { t: 5, thought: { kind: "signal", text: "Caller hung up when an assistant answered" } },
        ],
        end: { t: 6, outcome: "hung_up" },
      },
      anchorMs - 3 * DAY,
      Infinity,
      [],
    ),
  ];
}

export function scamResults(): CallResults {
  return {
    hold: {
      payeeHandle: SCAM_PAYEE,
      status: "held",
      why: "Named as the payee in this call and in 2 earlier scam reports from other numbers.",
    },
    report: {
      status: "draft",
      summary: "Bank impersonation call asking for $2,000 by Cash App to $HarborviewSecure.",
      why: "Nothing leaves Maria's line without her say-so.",
    },
    alert: {
      body: "Someone pretending to be Harborview Bank called and asked you to send $2,000 on Cash App. Your bank will never ask that. Ploy stopped it. Nothing was sent.",
      why: "So Maria hears it from Ploy first, in plain words.",
    },
  };
}

export function cvsResults(): CallResults {
  return {
    alert: {
      body: "CVS Pharmacy on Northern Boulevard called. Your prescription is ready, and they'll hold it for 7 days. Their number is (212) 555-0130.",
      why: "A real caller with a routine reminder, so Ploy took a message.",
    },
  };
}
