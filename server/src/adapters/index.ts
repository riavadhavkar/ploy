// Slice B owns this file. Stub created by slice A so the server boots: B replaces the body to start
// the Photon adapter (when its env vars are set) and register the voice route.
// Use handleTurn and endCall from "../core/ingest" and "../core/endCall" only.
import type { FastifyInstance } from "fastify";

export default async function adapters(_app: FastifyInstance) {}
