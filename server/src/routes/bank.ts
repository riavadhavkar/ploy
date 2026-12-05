// Mock bank: Cash App test payment, payee holds, transactions. Nothing here touches a real rail.
import type { FastifyInstance } from "fastify";
import { normalizePayee, payeeMatches, type CashAppRequest, type CashAppResponse, type PayeeHold, type Transaction } from "@ploy/shared";
import { col, oid, toApi } from "../db";

export async function bankRoutes(app: FastifyInstance) {
  app.post<{ Body: CashAppRequest }>("/api/bank/cashapp", async (req, reply): Promise<CashAppResponse | void> => {
    const { payee, amount } = req.body ?? ({} as CashAppRequest);
    if (typeof payee !== "string" || !payee.trim() || typeof amount !== "number" || !(amount > 0)) {
      return reply.code(400).send({ error: "body must be { payee, amount }" });
    }
    const key = normalizePayee(payee, "cashapp");
    const holds = await col.payeeHolds().find({ status: "held" }).toArray();
    const hold = holds.find((h) => payeeMatches(key, h.payeeKey));
    const status = hold ? "HELD" : "SENT";
    await col.transactions().insertOne({
      payee: payee.trim(),
      amount,
      method: "cashapp",
      status,
      ...(hold ? { holdId: hold._id.toHexString() } : {}),
      at: new Date(),
    });
    return hold ? { status, reason: hold.reason, holdId: hold._id.toHexString() } : { status };
  });

  app.get("/api/bank/holds", async () => {
    const holds = await col.payeeHolds().find({}).sort({ createdAt: -1 }).toArray();
    return holds.map((h) => toApi<PayeeHold>(h));
  });

  app.post<{ Params: { id: string } }>("/api/bank/holds/:id/release", async (req, reply) => {
    const id = oid(req.params.id);
    const hold = id
      ? await col.payeeHolds().findOneAndUpdate(
          { _id: id },
          [{ $set: { status: "released", releasedAt: { $ifNull: ["$releasedAt", "$$NOW"] } } }],
          { returnDocument: "after" },
        )
      : null;
    if (!hold) return reply.code(404).send({ error: "hold not found" });
    return toApi<PayeeHold>(hold);
  });

  app.get("/api/bank/transactions", async () => {
    const txs = await col.transactions().find({}).sort({ at: -1 }).toArray();
    return txs.map((t) => toApi<Transaction>(t));
  });
}
