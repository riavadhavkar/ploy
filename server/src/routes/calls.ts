// GET /api/calls, GET /api/calls/:id, POST /api/calls/:id/report/approve
import type { FastifyInstance } from "fastify";
import type { FraudReport } from "@ploy/shared";
import { bundle } from "../core/endCall";
import { col, oid, toApi } from "../db";

export async function callsRoutes(app: FastifyInstance) {
  app.get("/api/calls", async () => {
    const calls = await col.calls().find({}).sort({ startedAt: -1 }).toArray();
    return Promise.all(calls.map(bundle));
  });

  app.get<{ Params: { id: string } }>("/api/calls/:id", async (req, reply) => {
    const id = oid(req.params.id);
    const call = id ? await col.calls().findOne({ _id: id }) : null;
    if (!call) return reply.code(404).send({ error: "call not found" });
    return bundle(call);
  });

  app.post<{ Params: { id: string } }>("/api/calls/:id/report/approve", async (req, reply) => {
    const report = await col.fraudReports().findOneAndUpdate(
      { callId: req.params.id },
      [{ $set: { status: "approved", approvedAt: { $ifNull: ["$approvedAt", "$$NOW"] } } }],
      { sort: { createdAt: -1 }, returnDocument: "after" },
    );
    if (!report) return reply.code(404).send({ error: "no report for this call" });
    return toApi<FraudReport>(report);
  });
}
