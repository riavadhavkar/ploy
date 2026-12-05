// seedDemo(): drops and refills only the demo collections. Never touches the claim cache.
import { normalizePayee, normalizePhone } from "@ploy/shared";
import { col } from "../db";

const DAY = 24 * 60 * 60 * 1000;

export async function seedDemo(): Promise<void> {
  const now = Date.now();
  await Promise.all([
    col.contacts().deleteMany({}),
    col.calls().deleteMany({}),
    col.scamReports().deleteMany({}),
    col.payeeHolds().deleteMany({}),
    col.fraudReports().deleteMany({}),
    col.userAlerts().deleteMany({}),
    col.transactions().deleteMany({}),
  ]);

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
