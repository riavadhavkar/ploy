// Socket.IO server-to-dashboard events, typed by the shared contract.
import type { Server } from "socket.io";
import type { ServerEvents } from "@ploy/shared";

type Emitter = { [E in keyof ServerEvents]: (payload: ServerEvents[E]) => void };

let io: Server<Record<string, never>, Emitter> | undefined;

export function setIo(server: Server<Record<string, never>, Emitter>) {
  io = server;
}

export function emit<E extends keyof ServerEvents>(event: E, payload: ServerEvents[E]) {
  (io?.emit as ((e: E, p: ServerEvents[E]) => void) | undefined)?.call(io, event, payload);
}
