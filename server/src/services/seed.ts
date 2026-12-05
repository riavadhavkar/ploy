// seedDemo(): drops and refills only the demo collections. Never touches the claim cache.
import { normalizePayee, normalizePhone } from "@ploy/shared";
import { col } from "../db";

const DAY = 24 * 60 * 60 * 1000;

/** Empties every demo collection. With claimCache too, the database is left completely empty. */
export async function wipeDemo(opts: { claimCache?: boolean } = {}): Promise<void> {
  await Promise.all([
    ...(opts.claimCache ? [col.claimCache().deleteMany({})] : []),
    col.contacts().deleteMany({}),
    col.calls().deleteMany({}),
    col.scamReports().deleteMany({}),
    col.payeeHolds().deleteMany({}),
    col.fraudReports().deleteMany({}),
    col.userAlerts().deleteMany({}),
    col.transactions().deleteMany({}),
  ]);
}

export async function seedDemo(): Promise<void> {
  const now = Date.now();
  await wipeDemo();

  await col.contacts().insertMany([
    { name: "Dr. Patel's office", phone: normalizePhone("(212) 555-0101"), relation: "doctor" },
    { name: "Rosa", phone: normalizePhone("(718) 555-0102"), relation: "neighbor" },
    { name: "Harborview Bank", phone: normalizePhone("(800) 555-0100"), relation: "bank (official number)" },
  ]);

  const payeeHandle = "$HarborviewSecure";
  await col.scamReports().insertMany([
    {
      from: normalizePhone("(718) 555-0142"),
      scamType: "bank_fraud_dept",
      payeeHandle,
      payeeKey: normalizePayee(payeeHandle),
      reportedAt: new Date(now - 8 * DAY),
      source: "network",
    },
    {
      from: normalizePhone("(347) 555-0199"),
      scamType: "bank_fraud_dept",
      payeeHandle,
      payeeKey: normalizePayee(payeeHandle),
      reportedAt: new Date(now - 6 * DAY),
      source: "network",
    },
  ]);

  // Demo case 3: an earlier call from this number that ended in bait mode, so the number is flagged and
  // a new call from it opens in bait ("Known scam number"). No payee here, so case 2's links are unchanged.
  const knownFrom = normalizePhone(process.env.DEMO_KNOWN_SCAM_NUMBER || "+17185550142");
  const knownStart = now - 8 * DAY;
  const at = (sec: number) => new Date(knownStart + sec * 1000).toISOString();
  await col.calls().insertOne({
    channel: "voice",
    from: knownFrom,
    knownScamNumber: false,
    startedAt: new Date(knownStart),
    endedAt: new Date(knownStart + 95_000),
    lastTurnAt: new Date(knownStart + 90_000),
    mode: "bait",
    outcome: "scam_baited",
    transcript: [
      { speaker: "assistant", text: "Hi, this is Maria's assistant. Who's calling and what's it about?", at: at(0) },
      { speaker: "caller", text: "This is the Harborview Bank fraud department. Maria's account has been compromised.", at: at(6) },
      { speaker: "assistant", text: "One moment, I'll put you through.", at: at(12) },
      { speaker: "persona", text: "Hello? This is Maria. Is something wrong with my account?", at: at(18) },
      { speaker: "caller", text: "Yes ma'am, you need to move your savings to a secure account today.", at: at(30) },
      { speaker: "persona", text: "Oh dear. Let me find my glasses.", at: at(42) },
    ],
    scoreHistory: [{ score: 0.9, at: at(30) }],
    maxScore: 0.9,
    linked: [],
    evidence: [],
  });

  const tx = (payee: string, amount: number, method: string, daysAgo: number) => ({
    payee,
    amount,
    method,
    status: "SENT" as const,
    at: new Date(now - daysAgo * DAY),
  });
  await col.transactions().insertMany([
    tx("Con Edison", 84.12, "bank", 9),
    tx("CVS Pharmacy", 23.5, "card", 7),
    tx("Verizon", 65, "bank", 5),
    tx("Key Food", 47.89, "card", 3),
    tx("Rosa (plants)", 20, "cashapp", 2),
  ]);
}
