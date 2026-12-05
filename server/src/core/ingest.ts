// handleTurn(): the one entry point every adapter calls. See "Ingest logic" in the design doc.
import type { WithId } from "mongodb";
import {
  normalizePayee,
  normalizePhone,
  type Channel,
  type Extraction,
  type Mode,
  type Speaker,
  type Turn,
  type TurnResponse,
} from "@ploy/shared";
import { col, oid, type CallDoc } from "../db";
import { emit } from "../realtime";
import { extract } from "../services/extract";
import { BAIT_STALL, guardViolation, SCREENING_STALL } from "../services/guard";
import { withTimeout } from "../services/llm";
import { findLinked } from "../services/payeeLink";
import { baitReply, screeningReply } from "../services/reply";
import { checkClaim, youcomEnabled } from "../services/youcom";
import { endCallNow, resetIdleTimer } from "./endCall";
import { log } from "./log";
import { enqueue } from "./queue";

export const HANDOFF_LINE = "One moment, I'll put you through.";
// Maria's last line once the payment details are in: the call ends right after it.
export const BAIT_GOODBYE_LINE = "Oh, someone's at the door, dear. I'll call you right back. Goodbye.";
export const TAKE_MESSAGE_LINE =
  "Thank you. Maria can't come to the phone right now, but I'll pass your message along. Goodbye.";

const BAIT_THRESHOLD = 0.8;
// Maria hangs up after this many lines even without payment details (code theft, remote access,
// a caller who never names a payee), so a bait call can't run forever.
const MAX_MARIA_LINES = 3;
const REPLY_TIMEOUT_MS = 15_000;
const MAX_CLAIM_CHECKS = 2;

// Claims already started per call (server-side dedupe, case-insensitive).
const claimsStarted = new Map<string, Set<string>>();
export function clearClaimState() {
  claimsStarted.clear();
}

export async function handleTurn(channel: Channel, from: string, text: string, callId?: string): Promise<TurnResponse> {
  const fromN = normalizePhone(from);
  let key = fromN;
  const id = callId ? oid(callId) : undefined;
  if (id) {
    const existing = await col.calls().findOne({ _id: id }, { projection: { from: 1 } });
    if (existing) key = existing.from;
  }
  return enqueue(key, () => runTurn(channel, fromN, text, id ? callId : undefined));
}

/**
 * Adds an agent line the server didn't generate (the voice agent's configured greeting) as the first
 * `assistant` turn of the caller's call, opening the call if needed, so the transcript, the extractor
 * and the screening prompt all see it. Runs in the call's queue. Only writes to a call with an empty
 * transcript, so repeating it is harmless. Returns the call id.
 */
export async function addGreeting(channel: Channel, from: string, text: string, callId?: string): Promise<{ callId: string }> {
  const fromN = normalizePhone(from);
  return enqueue(fromN, async () => {
    const call = await findOrOpen(channel, fromN, callId);
    const cid = call._id.toHexString();
    const line = text.trim();
    if (!line || call.endedAt || call.mode === "trusted" || call.transcript.length > 0) return { callId: cid };
    const turn: Turn = { speaker: "assistant", text: line, at: new Date().toISOString() };
    const lastTurnAt = new Date(turn.at);
    await col.calls().updateOne({ _id: call._id }, { $push: { transcript: turn }, $set: { lastTurnAt } });
    emit("turn:new", { callId: cid, turn });
    resetIdleTimer(cid);
    return { callId: cid };
  });
}

async function runTurn(channel: Channel, from: string, text: string, callId?: string): Promise<TurnResponse> {
  // 1. Find or open the call.
  let call = await findOrOpen(channel, from, callId);
  const id = call._id;
  const cid = id.toHexString();
  if (call.endedAt) return { callId: cid, replies: [], ended: true };

  // 2. Append the caller turn.
  const callerTurn: Turn = { speaker: "caller", text, at: new Date().toISOString() };
  call.transcript.push(callerTurn);
  call.lastTurnAt = new Date(callerTurn.at);
  await col.calls().updateOne({ _id: id }, { $push: { transcript: callerTurn }, $set: { lastTurnAt: call.lastTurnAt } });
  emit("turn:new", { callId: cid, turn: callerTurn });
  resetIdleTimer(cid);
  const hangUp = /\bbye\b/i.test(text);

  // 3. Trusted or finished calls stop here. No LLM runs.
  if (call.mode === "trusted" || call.mode === "message_taken") {
    if (hangUp) await endCallNow(id, "caller said bye");
    return { callId: cid, replies: [], ended: hangUp };
  }

  // Latency: start the reply for the current mode now, in parallel with the extractor. It is only
  // used if step 7 keeps the mode and needs a generated reply; otherwise it is discarded. Bait mode is
  // one-way, so a bait reply is always used (its "next to ask" comes from the previous analysis).
  // safeReply never rejects, so an unused promise can't leak an error.
  const snapshot = [...call.transcript];
  const early =
    hangUp
      ? undefined
      : call.mode === "screening"
        ? safeReply("screening", () => screeningReply(snapshot))
        : safeReply("bait", () => baitReply(snapshot, call.analysis, !snapshot.some((t) => t.speaker === "persona")));

  // 4. Extract (retry once; on a second failure keep the previous analysis).
  const analysis = await extractWithRetry(call.transcript);
  if (analysis) {
    const at = new Date().toISOString();
    call.analysis = analysis;
    call.scoreHistory.push({ score: analysis.scamScore, at });
    call.maxScore = Math.max(call.maxScore, analysis.scamScore);
    await col.calls().updateOne(
      { _id: id },
      { $set: { analysis, maxScore: call.maxScore }, $push: { scoreHistory: { score: analysis.scamScore, at } } },
    );

    // 5. Payee.
    await updatePayee(call, analysis);
    emit("analysis:update", {
      callId: cid,
      analysis,
      mode: call.mode,
      maxScore: call.maxScore,
      timeToRevealSec: call.timeToRevealSec,
    });

    // 6. Claims (background).
    startClaimChecks(cid, analysis.claimsToVerify);
  }

  if (hangUp) {
    await endCallNow(id, "caller said bye");
    return { callId: cid, replies: [], ended: true };
  }

  // 7. Mode switch and reply.
  emit("agent:typing", { callId: cid, typing: true });
  const out: { speaker: Speaker; text: string }[] = [];
  let endAfter = false;
  const prevMode = call.mode;
  const score = call.analysis?.scamScore ?? 0;
  const callerTurns = call.transcript.filter((t) => t.speaker === "caller").length;

  const say = async (speaker: Speaker, text: string) => {
    const turn: Turn = { speaker, text, at: new Date().toISOString() };
    call.transcript.push(turn);
    await col.calls().updateOne({ _id: id }, { $push: { transcript: turn } });
    emit("turn:new", { callId: cid, turn });
    out.push({ speaker, text });
  };

  try {
    if (call.mode === "screening") {
      const takeMessage =
        (call.analysis?.recommendedAction === "take_message" && score < 0.3) ||
        (callerTurns >= 3 && call.maxScore < 0.5) ||
        callerTurns >= 5;
      if (score >= BAIT_THRESHOLD) {
        await setMode(call, "bait");
        await say("assistant", HANDOFF_LINE);
        await say("persona", await safeReply("bait", () => baitReply(call.transcript, call.analysis, true)));
      } else if (takeMessage) {
        await setMode(call, "message_taken");
        await say("assistant", TAKE_MESSAGE_LINE);
        endAfter = true;
      } else {
        await say("assistant", await (early ?? safeReply("screening", () => screeningReply(call.transcript))));
      }
    } else if (call.mode === "bait") {
      const mariaLines = call.transcript.filter((t) => t.speaker === "persona").length;
      if (hasPaymentDetails(call.analysis) || mariaLines >= MAX_MARIA_LINES) {
        // The payment details are in, or Maria has stalled long enough: she hangs up.
        await say("persona", BAIT_GOODBYE_LINE);
        endAfter = true;
      } else {
        await say("persona", await early!);
      }
    }
  } finally {
    emit("agent:typing", { callId: cid, typing: false });
  }

  if (call.mode !== prevMode && call.analysis) {
    emit("analysis:update", {
      callId: cid,
      analysis: call.analysis,
      mode: call.mode,
      maxScore: call.maxScore,
      timeToRevealSec: call.timeToRevealSec,
    });
  }

  if (endAfter) await endCallNow(id, call.mode === "bait" ? "Maria hung up" : "message taken");
  return { callId: cid, replies: out.map((r) => r.text), ended: endAfter };
}

// Methods with no account to hold: the method and amount are all there is to get.
const NO_PAYEE_METHODS = new Set(["giftcard", "cash_courier"]);

function hasPaymentDetails(analysis?: Extraction): boolean {
  const ex = analysis?.extracted;
  if (!ex?.paymentMethod || ex.amount === undefined || ex.amount === null) return false;
  return NO_PAYEE_METHODS.has(ex.paymentMethod) || !!ex.payeeHandle;
}

async function findOrOpen(channel: Channel, from: string, callId?: string): Promise<WithId<CallDoc>> {
  const byId = callId ? await col.calls().findOne({ _id: oid(callId)! }) : null;
  if (byId) return byId;
  const open = await col.calls().findOne({ from, endedAt: { $exists: false } }, { sort: { startedAt: -1 } });
  if (open) return open;

  const contact = await col.contacts().findOne({ phone: from });
  const synthetic = from.startsWith("mock:") || from.startsWith("voice:");
  const flagged =
    !contact && !synthetic
      ? await col.calls().findOne({ from, endedAt: { $exists: true }, mode: "bait" })
      : null;
  const now = new Date();
  const doc: CallDoc = {
    channel,
    from,
    knownScamNumber: !!flagged,
    startedAt: now,
    lastTurnAt: now,
    mode: contact ? "trusted" : flagged ? "bait" : "screening",
    transcript: [],
    scoreHistory: [],
    maxScore: 0,
    linked: [],
    evidence: [],
    ...(contact ? { contactName: contact.name } : {}),
  };
  const r = await col.calls().insertOne(doc);
  const call = { _id: r.insertedId, ...doc };
  emit("call:started", {
    callId: r.insertedId.toHexString(),
    channel,
    from,
    mode: doc.mode,
    contactName: doc.contactName,
    knownScamNumber: doc.knownScamNumber,
  });
  log.info(`[call] ${r.insertedId.toHexString()} started (${channel}, mode ${doc.mode})`);
  return call;
}

async function extractWithRetry(transcript: Turn[]): Promise<Extraction | undefined> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await extract(transcript);
    } catch (err) {
      log.warn(`[extract] attempt ${attempt} failed: ${(err as Error).message}`);
    }
  }
  return undefined;
}

async function updatePayee(call: WithId<CallDoc>, analysis: Extraction) {
  const handle = analysis.extracted.payeeHandle;
  if (!handle) return;
  const key = normalizePayee(handle, analysis.extracted.paymentMethod);
  if (key === call.payeeKey) {
    if (handle !== call.payeeHandle) {
      call.payeeHandle = handle;
      await col.calls().updateOne({ _id: call._id }, { $set: { payeeHandle: handle } });
    }
    return;
  }
  call.payeeHandle = handle;
  call.payeeKey = key;
  if (call.timeToRevealSec === undefined) {
    call.timeToRevealSec = Math.round((Date.now() - call.startedAt.getTime()) / 1000);
  }
  call.linked = await findLinked(key, call._id);
  await col.calls().updateOne(
    { _id: call._id },
    { $set: { payeeHandle: handle, payeeKey: key, timeToRevealSec: call.timeToRevealSec, linked: call.linked } },
  );
  emit("payee:linked", { callId: call._id.toHexString(), payeeHandle: handle, payeeKey: key, linked: call.linked });
}

function startClaimChecks(callId: string, claims: string[]) {
  if (!youcomEnabled()) return;
  const started = claimsStarted.get(callId) ?? new Set<string>();
  claimsStarted.set(callId, started);
  for (const claim of claims) {
    const k = claim.trim().toLowerCase();
    if (!k || started.has(k) || started.size >= MAX_CLAIM_CHECKS) continue;
    started.add(k);
    checkClaim(claim)
      .then(async (evidence) => {
        const id = oid(callId)!;
        await col.calls().updateOne({ _id: id }, { $push: { evidence } });
        emit("evidence:new", { callId, evidence });
      })
      .catch((err) => log.warn(`[youcom] "${claim}": ${(err as Error).message}`));
  }
}

async function setMode(call: WithId<CallDoc>, mode: Mode) {
  call.mode = mode;
  await col.calls().updateOne({ _id: call._id }, { $set: { mode } });
}

async function safeReply(mode: "screening" | "bait", gen: () => Promise<string>): Promise<string> {
  const stall = mode === "bait" ? BAIT_STALL : SCREENING_STALL;
  let text: string;
  try {
    text = await withTimeout(gen(), REPLY_TIMEOUT_MS, `${mode} reply`);
  } catch (err) {
    log.warn(`[reply] ${mode} failed, using stall: ${(err as Error).message}`);
    return stall;
  }
  const rule = guardViolation(text);
  if (rule) {
    log.warn(`[guard] blocked ${mode} reply (${rule}): ${JSON.stringify(text)}`);
    return stall;
  }
  return text;
}
