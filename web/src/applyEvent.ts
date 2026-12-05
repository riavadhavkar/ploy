// Pure function: applies one server event to the list of call bundles (newest first).
// Used by the dashboard store and by the fake server in fakeEvents.ts.
import type { CallBundle, EventName, ServerEvents } from "@ploy/shared";

export function applyEvent<E extends EventName>(bundles: CallBundle[], name: E, payload: ServerEvents[E]): CallBundle[] {
  const now = new Date().toISOString();
  const p = payload as any;

  if (name === "demo:reset") return [];

  if (name === "call:started") {
    if (bundles.some((b) => b.call.id === p.callId)) return bundles;
    const fresh: CallBundle = {
      call: {
        id: p.callId,
        channel: p.channel,
        from: p.from,
        mode: p.mode,
        contactName: p.contactName,
        knownScamNumber: p.knownScamNumber,
        // The event has no timestamps; the client clock stands in until the next GET /api/calls.
        startedAt: now,
        lastTurnAt: now,
        transcript: [],
        scoreHistory: [],
        maxScore: 0,
        linked: [],
        evidence: [],
      },
    };
    return [fresh, ...bundles];
  }

  if (name === "agent:typing") return bundles; // typing lives outside the bundles

  return bundles.map((b) => {
    if (b.call.id !== p.callId) return b;
    const call = b.call;
    switch (name) {
      case "turn:new": {
        const t = p.turn;
        const dup = call.transcript.some((x) => x.at === t.at && x.speaker === t.speaker && x.text === t.text);
        if (dup) return b;
        return {
          ...b,
          call: { ...call, transcript: [...call.transcript, t], lastTurnAt: t.speaker === "caller" ? t.at : call.lastTurnAt },
        };
      }
      case "analysis:update":
        return {
          ...b,
          call: {
            ...call,
            analysis: p.analysis,
            mode: p.mode,
            maxScore: p.maxScore,
            timeToRevealSec: p.timeToRevealSec ?? call.timeToRevealSec,
          },
        };
      case "evidence:new": {
        if (call.evidence.some((e) => e.claim === p.evidence.claim)) return b;
        return { ...b, call: { ...call, evidence: [...call.evidence, p.evidence] } };
      }
      case "payee:linked":
        return { ...b, call: { ...call, payeeHandle: p.payeeHandle, payeeKey: p.payeeKey, linked: p.linked } };
      case "call:ended":
        return {
          call: { ...call, outcome: p.outcome, endedAt: call.endedAt ?? now },
          hold: p.hold ?? b.hold,
          report: p.report ?? b.report,
          alert: p.alert ?? b.alert,
        };
      default:
        return b;
    }
  });
}
