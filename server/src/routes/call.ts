// POST /api/call/:id/turn, POST /api/call/:id/end
import type { FastifyInstance } from "fastify";
import type { Channel, TurnRequest } from "@ploy/shared";
import { endCall } from "../core/endCall";
import { handleTurn } from "../core/ingest";

const CHANNELS: Channel[] = ["mock", "sms", "voice"];

export async function callRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string }; Body: TurnRequest }>("/api/call/:id/turn", async (req, reply) => {
    const { channel, from, text } = req.body ?? ({} as TurnRequest);
    if (!CHANNELS.includes(channel) || typeof from !== "string" || !from.trim() || typeof text !== "string" || !text.trim()) {
      return reply.code(400).send({ error: "body must be { channel, from, text }" });
    }
    const callId = req.params.id === "new" ? undefined : req.params.id;
    return handleTurn(channel, from, text.trim(), callId);
  });

  app.post<{ Params: { id: string } }>("/api/call/:id/end", async (req, reply) => {
    const outcome = await endCall(req.params.id, "end requested");
    if (!outcome) return reply.code(404).send({ error: "call not found" });
    return { ok: true, outcome };
  });
}
