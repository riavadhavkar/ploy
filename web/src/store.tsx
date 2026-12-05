// One state store for the dashboard. Loads GET /api/calls on connect and every reconnect,
// then applies Socket.IO events. HTTP results (release, approve) patch it directly.
import { createContext, useContext, useEffect, useReducer, useRef, type ReactNode } from "react";
import { api } from "./api";
import { applyEvent } from "./applyEvent";
import { EVENT_NAMES, type CallBundle, type EventName, type FraudReport, type PayeeHold } from "@ploy/shared";
import { socket } from "./socket";

type State = {
  bundles: CallBundle[]; // newest first
  selectedId?: string;
  userPicked: boolean; // once the user clicks a call, stop auto-selecting newer ones until a new call starts
  typing: Record<string, boolean>;
  resetCount: number;
};

type Action =
  | { type: "load"; bundles: CallBundle[] }
  | { type: "event"; name: EventName; payload: any }
  | { type: "select"; id: string }
  | { type: "hold"; hold: PayeeHold }
  | { type: "report"; report: FraudReport };

const initial: State = { bundles: [], userPicked: false, typing: {}, resetCount: 0 };

const newestFirst = (b: CallBundle[]) => [...b].sort((x, y) => y.call.startedAt.localeCompare(x.call.startedAt));

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "load": {
      const bundles = newestFirst(action.bundles);
      const keep = state.selectedId && bundles.some((b) => b.call.id === state.selectedId);
      return { ...state, bundles, selectedId: keep ? state.selectedId : bundles[0]?.call.id, userPicked: keep ? state.userPicked : false };
    }
    case "event": {
      const { name, payload } = action;
      if (name === "demo:reset") return { ...initial, resetCount: state.resetCount + 1 };
      if (name === "agent:typing") return { ...state, typing: { ...state.typing, [payload.callId]: payload.typing } };
      const bundles = applyEvent(state.bundles, name, payload);
      if (name === "call:started") return { ...state, bundles, selectedId: payload.callId, userPicked: false };
      if (name === "call:ended") return { ...state, bundles, typing: { ...state.typing, [payload.callId]: false } };
      return { ...state, bundles };
    }
    case "select":
      return { ...state, selectedId: action.id, userPicked: true };
    case "hold":
      return { ...state, bundles: state.bundles.map((b) => (b.hold?.id === action.hold.id ? { ...b, hold: action.hold } : b)) };
    case "report":
      return { ...state, bundles: state.bundles.map((b) => (b.call.id === action.report.callId ? { ...b, report: action.report } : b)) };
  }
}

const Ctx = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    const load = () =>
      api
        .listCalls()
        .then((bundles) => dispatch({ type: "load", bundles }))
        .catch((e) => console.error("GET /api/calls failed", e));

    const handlers = EVENT_NAMES.map((name) => {
      const h = (payload: any) => {
        dispatch({ type: "event", name, payload });
        if (name === "demo:reset") return void load();
        // An event for a call we don't know (e.g. joined mid-call): resync from the server.
        if (name !== "call:started" && payload?.callId && !ref.current.bundles.some((b) => b.call.id === payload.callId)) load();
      };
      socket.on(name, h);
      return [name, h] as const;
    });
    socket.on("connect", load);
    if (socket.connected) load();

    return () => {
      handlers.forEach(([name, h]) => socket.off(name, h));
      socket.off("connect", load);
    };
  }, []);

  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore outside StoreProvider");
  const { state, dispatch } = ctx;
  const selected = state.bundles.find((b) => b.call.id === state.selectedId);
  return { state, dispatch, selected };
}
