import { io } from "socket.io-client";
import { FAKE, fakeSocket } from "./fakeEvents";

export type SocketLike = {
  connected: boolean;
  on(name: string, handler: (payload: any) => void): unknown;
  off(name: string, handler: (payload: any) => void): unknown;
};

// Real mode: same origin; Vite proxies /socket.io to the server on :3001.
export const socket: SocketLike = FAKE ? fakeSocket : io({ path: "/socket.io" });
