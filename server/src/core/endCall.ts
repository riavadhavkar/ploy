// End-call logic (hold, report draft, user alert) and the idle timers.
import type { ObjectId } from "mongodb";
import type { CallBundle, FraudReport, Outcome, PayeeHold, UserAlert } from "@ploy/shared";
import { col, oid, toApi, type CallDoc } from "../db";
import { emit } from "../realtime";
import {
  fraudReportBody,
  holdMethod,
  holdReason,
  messageAlert,
  scamBlockedAlert,
  scamNoPayeeAlert,
} from "../services/templates";
import { log } from "./log";
import { enqueue } from "./queue";

export const IDLE_MS = 5 * 60 * 1000;
const idleTimers = new Map<string, NodeJS.Timeout>();

export function resetIdleTimer(callId: string) {
  clearIdleTimer(callId);
  idleTimers.set(
    callId,
    setTimeout(() => {
      idleTimers.delete(callId);
      endCall(callId, "idle").catch((e) => log.error(`[endCall] idle ${callId}: ${(e as Error).message}`));
    }, IDLE_MS),
  );
}

export function clearIdleTimer(callId: string) {
  const t = idleTimers.get(callId);
  if (t) clearTimeout(t);
  idleTimers.delete(callId);
}

export function clearAllIdleTimers() {
  for (const t of idleTimers.values()) clearTimeout(t);
  idleTimers.clear();
}

/** Ends a call from outside a turn (End call button, idle timer, adapters). Goes through the call's queue. */
export async function endCall(callId: string, reason: string): Promise<Outcome | undefined> {
  const id = oid(callId);
  if (!id) return undefined;
  const call = await col.calls().findOne({ _id: id });
  if (!call) return undefined;
  return enqueue(call.from, () => endCallNow(id, reason));
}

/** Same logic without the queue: only for code already running inside the call's queue. Idempotent. */
export async function endCallNow(id: ObjectId, reason: string): Promise<Outcome | undefined> {
  const call = await col.calls().findOne({ _id: id });
  if (!call) return undefined;
  if (call.endedAt) return call.outcome;
  const callId = id.toHexString();
  clearIdleTimer(callId);
  const now = new Date();

  let outcome: Outcome;
  let hold: PayeeHold | undefined;
  let report: FraudReport | undefined;
  let alert: UserAlert | undefined;

  if (call.mode === "bait" && call.payeeKey && call.payeeHandle) {
    outcome = "scam_baited";
    const method = holdMethod(call.analysis?.extracted.paymentMethod, call.payeeKey);
    const holdDoc = await col.payeeHolds().findOneAndUpdate(
      { payeeKey: call.payeeKey },
      {
        $set: {
          method,
          payeeHandle: call.payeeHandle,
          payeeKey: call.payeeKey,
          status: "held",
          reason: holdReason(call, method),
          callId,
          createdAt: now,
        },
        $unset: { releasedAt: "" },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (holdDoc) hold = toApi<PayeeHold>(holdDoc);
    report = await insertReport(callId, fraudReportBody(call), now);
    alert = await insertAlert(callId, "scam_blocked", scamBlockedAlert(call), now);
  } else if (call.mode === "bait") {
    // A scam with no payee to hold (gift cards, cash courier, asking for codes): still a report and an alert.
    outcome = "hung_up";
    report = await insertReport(callId, fraudReportBody(call), now);
    alert = await insertAlert(callId, "scam_no_payee", scamNoPayeeAlert(call), now);
  } else if (call.mode === "message_taken") {
    outcome = "message_taken";
    alert = await insertAlert(callId, "message", messageAlert(call), now);
  } else if (call.mode === "trusted") {
    outcome = "trusted_passed";
  } else {
    outcome = "hung_up";
  }

  await col.calls().updateOne({ _id: id }, { $set: { endedAt: now, outcome } });
  log.info(`[endCall] ${callId} ${outcome} (${reason})`);
  emit("call:ended", { callId, outcome, hold, report, alert });
  return outcome;
}

async function insertReport(callId: string, body: string, createdAt: Date): Promise<FraudReport> {
  const doc = { callId, status: "draft" as const, body, createdAt };
  const r = await col.fraudReports().insertOne(doc);
  return toApi<FraudReport>({ _id: r.insertedId, ...doc });
}

async function insertAlert(callId: string, kind: UserAlert["kind"], body: string, createdAt: Date): Promise<UserAlert> {
  const doc = { callId, kind, body, createdAt };
  const r = await col.userAlerts().insertOne(doc);
  return toApi<UserAlert>({ _id: r.insertedId, ...doc });
}

/** The call plus its report, alert and hold, as the HTTP API returns it. */
export async function bundle(call: CallDoc & { _id: ObjectId }): Promise<CallBundle> {
  const callId = call._id.toHexString();
  const [report, alert, hold] = await Promise.all([
    col.fraudReports().findOne({ callId }, { sort: { createdAt: -1 } }),
    col.userAlerts().findOne({ callId }, { sort: { createdAt: -1 } }),
    col.payeeHolds().findOne({ callId }),
  ]);
  return {
    call: toApi(call),
    report: report ? toApi<FraudReport>(report) : undefined,
    alert: alert ? toApi<UserAlert>(alert) : undefined,
    hold: hold ? toApi<PayeeHold>(hold) : undefined,
  };
}

/** On server start: end stale open calls, restart idle timers for the rest. */
export async function recoverOpenCalls() {
  const open = await col.calls().find({ endedAt: { $exists: false } }).toArray();
  for (const c of open) {
    const age = Date.now() - c.lastTurnAt.getTime();
    if (age > IDLE_MS) await endCallNow(c._id, "stale on restart");
    else resetIdleTimer(c._id.toHexString());
  }
}
