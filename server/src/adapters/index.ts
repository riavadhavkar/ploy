// Slice B: Fastify plugin that starts the input adapters.
// Adapters only use handleTurn and endCall from the core; they never import services/.
// - Photon iMessage (Phase 2): starts when PHOTON_PROJECT_ID, PHOTON_API_KEY and PHOTON_AGENT_HANDLE are set.
// - Voice (Phase 3): ElevenLabs Custom LLM route at /voice/v1/chat/completions (always registered;
//   protected by VOICE_LLM_SECRET when set).
import type { FastifyInstance } from "fastify";
import { endCall } from "../core/endCall";
import { addGreeting, handleTurn } from "../core/ingest";
import { photonConfigFromEnv, startPhotonAdapter } from "./photon";
import { registerVoiceRoute } from "./voice";

export default async function adapters(app: FastifyInstance) {
  registerVoiceRoute(app, { handleTurn, endCall, addGreeting, secret: process.env.VOICE_LLM_SECRET || undefined });
  app.log.info(`Voice route ready at /voice/v1 (${process.env.VOICE_LLM_SECRET ? "secret required" : "no secret set"})`);

  const photon = photonConfigFromEnv();
  if (!photon) {
    app.log.info("Photon adapter off (set PHOTON_PROJECT_ID, PHOTON_API_KEY and PHOTON_AGENT_HANDLE to enable)");
    return;
  }
  const log = { info: (m: string) => app.log.info(m), warn: (m: string) => app.log.warn(m), error: (m: string) => app.log.error(m) };
  const adapter = startPhotonAdapter(photon, (channel, from, text) => handleTurn(channel, from, text), log);
  app.addHook("onClose", async () => adapter.stop());
}
