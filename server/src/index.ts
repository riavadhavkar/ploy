// Fastify bootstrap, Socket.IO, Mongo, adapters.
import Fastify from "fastify";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";

const ENV_FILE = join(dirname(fileURLToPath(import.meta.url)), "../../.env");
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const { connectDb } = await import("./db");
const { setIo } = await import("./realtime");
const { setLog } = await import("./core/log");
const { recoverOpenCalls } = await import("./core/endCall");
const { col } = await import("./db");
const { seedDemo } = await import("./services/seed");
const { callRoutes } = await import("./routes/call");
const { callsRoutes } = await import("./routes/calls");
const { bankRoutes } = await import("./routes/bank");
const { demoRoutes } = await import("./routes/demo");
const { default: adapters } = await import("./adapters/index");

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? "info" } });
setLog({
  info: (m) => app.log.info(m),
  warn: (m) => app.log.warn(m),
  error: (m) => app.log.error(m),
});

await connectDb(app.log);
if ((await col.contacts().countDocuments()) === 0) {
  app.log.info("Empty database: seeding demo data");
  await seedDemo();
}
await recoverOpenCalls();

const io = new Server(app.server, { cors: { origin: true } });
setIo(io);

await app.register(callRoutes);
await app.register(callsRoutes);
await app.register(bankRoutes);
await app.register(demoRoutes);
await app.register(adapters);
app.get("/api/health", async () => ({ ok: true }));

const { llmEnabled } = await import("./services/llm");
if (process.env.PLOY_FAKE_LLM === "1") app.log.info("PLOY_FAKE_LLM=1: keyword extractor and canned replies");
else if (!llmEnabled()) app.log.warn("DEEPSEEK_API_KEY not set: replies fall back to stall lines");
else app.log.info("LLM: DeepSeek");

await app.listen({ port: Number(process.env.PORT ?? 3001), host: "0.0.0.0" });
