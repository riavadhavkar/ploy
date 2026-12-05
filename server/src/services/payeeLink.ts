// Prior ended calls and network scam reports that share a payee (one-typo tolerant).
import type { ObjectId } from "mongodb";
import { payeeMatches, type LinkedItem } from "@ploy/shared";
import { col } from "../db";

export async function findLinked(payeeKey: string, excludeCallId: ObjectId): Promise<LinkedItem[]> {
  const [calls, reports] = await Promise.all([
    col.calls().find({ payeeKey: { $exists: true }, endedAt: { $exists: true }, _id: { $ne: excludeCallId } }).toArray(),
    col.scamReports().find({}).toArray(),
  ]);
  const items: LinkedItem[] = [
    ...calls
      .filter((c) => c.payeeKey && payeeMatches(payeeKey, c.payeeKey))
      .map((c) => ({ id: c._id.toHexString(), source: "call" as const, from: c.from, at: c.startedAt.toISOString() })),
    ...reports
      .filter((r) => payeeMatches(payeeKey, r.payeeKey))
      .map((r) => ({ id: r._id.toHexString(), source: "report" as const, from: r.from, at: r.reportedAt.toISOString() })),
  ];
  return items.sort((a, b) => a.at.localeCompare(b.at));
}
