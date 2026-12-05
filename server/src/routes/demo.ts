// POST /api/demo/reset: reseed, clear in-memory timers and queues, tell the dashboard.
import type { FastifyInstance } from "fastify";
import { clearAllIdleTimers } from "../core/endCall";
import { clearClaimState } from "../core/ingest";
import { clearQueues } from "../core/queue";
import { emit } from "../realtime";
import { seedDemo } from "../services/seed";

export async function demoRoutes(app: FastifyInstance) {
  app.post("/api/demo/reset", async () => {
    clearAllIdleTimers();
    clearQueues();
    clearClaimState();
    await seedDemo();
    emit("demo:reset", {});
    return { ok: true };
  });
}
