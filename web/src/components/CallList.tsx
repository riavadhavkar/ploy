import { useStore } from "../store";
import { channelLabel, formatFrom, statusBadge, timeOfDay } from "../format";
import { Chip, Panel } from "./ui";

export function CallList() {
  const { state, dispatch } = useStore();
  return (
    <Panel className="flex flex-col min-h-0 p-4">
      <h2 className="text-lg font-semibold text-neutral-600 mb-3">Incoming calls</h2>
      {state.bundles.length === 0 && <p className="text-neutral-500">No calls yet.</p>}
      <ul className="flex flex-col gap-3 overflow-y-auto">
        {state.bundles.map(({ call }) => {
          const badge = statusBadge(call);
          const selected = call.id === state.selectedId;
          return (
            <li key={call.id}>
              <button
                onClick={() => dispatch({ type: "select", id: call.id })}
                className={`w-full text-left rounded-lg border p-3 ${selected ? "border-2 border-neutral-900" : "border-neutral-200 hover:border-neutral-400"}`}
              >
                <div className="text-lg font-semibold">{call.contactName ?? formatFrom(call.from)}</div>
                <div className="text-neutral-500">
                  {channelLabel[call.channel]} · {timeOfDay(call.startedAt)}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Chip tone={badge.tone}>{badge.label}</Chip>
                  {call.knownScamNumber && <Chip tone="live">Known scam number</Chip>}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
