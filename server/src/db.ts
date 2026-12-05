// Mongo client, database record types (*Doc) and the toApi() converter.
// Docs use ObjectId _id and Date for top-level timestamps; nested items (turns, scoreHistory,
// linked) keep ISO strings, the same as the API shapes.
import { MongoClient, ObjectId, type Collection, type Db, type WithId } from "mongodb";
import type {
  Call,
  Contact,
  Evidence,
  FraudReport,
  PayeeHold,
  ScamReport,
  Transaction,
  UserAlert,
} from "@ploy/shared";

type Dated<T, K extends keyof T> = Omit<T, "id" | K> & { [P in K]: T[P] extends string ? Date : Date | undefined };

export type ContactDoc = Omit<Contact, "id">;
export type CallDoc = Dated<Call, "startedAt" | "endedAt" | "lastTurnAt">;
export type ScamReportDoc = Dated<ScamReport, "reportedAt">;
export type PayeeHoldDoc = Dated<PayeeHold, "createdAt" | "releasedAt">;
export type FraudReportDoc = Dated<FraudReport, "createdAt" | "approvedAt">;
export type UserAlertDoc = Dated<UserAlert, "createdAt">;
export type TransactionDoc = Dated<Transaction, "at">;
export type ClaimCacheDoc = { claimKey: string; evidence: Evidence; createdAt: Date };

let client: MongoClient | undefined;
let db: Db | undefined;

export async function connectDb(log: { info: (m: string) => void; warn: (m: string) => void }): Promise<Db> {
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    log.warn("MONGODB_URI not set: starting an in-memory MongoDB (data is lost on restart)");
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri();
  }
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  db = client.db(process.env.MONGODB_DB ?? "ploy");
  await Promise.all([
    col.calls().createIndex({ from: 1, endedAt: 1 }),
    col.claimCache().createIndex({ claimKey: 1 }, { unique: true }),
  ]);
  log.info("MongoDB connected");
  return db;
}

export async function closeDb() {
  await client?.close();
}

function d(): Db {
  if (!db) throw new Error("DB not connected");
  return db;
}

export const col = {
  contacts: (): Collection<ContactDoc> => d().collection("contacts"),
  calls: (): Collection<CallDoc> => d().collection("calls"),
  scamReports: (): Collection<ScamReportDoc> => d().collection("scamReports"),
  payeeHolds: (): Collection<PayeeHoldDoc> => d().collection("payeeHolds"),
  fraudReports: (): Collection<FraudReportDoc> => d().collection("fraudReports"),
  userAlerts: (): Collection<UserAlertDoc> => d().collection("userAlerts"),
  transactions: (): Collection<TransactionDoc> => d().collection("transactions"),
  claimCache: (): Collection<ClaimCacheDoc> => d().collection("claimCache"),
};

/** Converts a doc to its API shape: _id -> id (hex), Date -> ISO string, null -> dropped. */
export function toApi<T>(doc: WithId<object>): T {
  const out: Record<string, unknown> = { id: doc._id.toHexString() };
  for (const [k, v] of Object.entries(doc)) {
    if (k === "_id" || v === null || v === undefined) continue;
    out[k] = v instanceof Date ? v.toISOString() : v instanceof ObjectId ? v.toHexString() : v;
  }
  return out as T;
}

export function oid(id: string): ObjectId | undefined {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : undefined;
}
