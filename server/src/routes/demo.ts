// POST /api/demo/reset: reseed, clear in-memory timers and queues, tell the dashboard.
// POST /api/demo/wipe: same, but empties everything instead of reseeding.
import type { FastifyInstance } from "fastify";
import { clearAllIdleTimers } from "../core/endCall";
import { clearClaimState } from "../core/ingest";
import { clearQueues } from "../core/queue";
import { emit } from "../realtime";
import { seedDemo, wipeDemo } from "../services/seed";

export async function demoRoutes(app: FastifyInstance) {
  app.post("/api/demo/reset", async () => {
    clearAllIdleTimers();
    clearQueues();
    clearClaimState();
    await seedDemo();
    emit("demo:reset", {});
    return { ok: true };
  });

  // POST /api/demo/wipe: like reset, but leaves every collection empty (no seed data, no claim cache).
  // The payee link, trusted contacts and known-number cases need a reset (reseed) to work again.
  app.post("/api/demo/wipe", async () => {
    clearAllIdleTimers();
    clearQueues();
    clearClaimState();
    await wipeDemo({ claimCache: true });
    emit("demo:reset", {});
    return { ok: true };
  });
}
