import { useStore } from "../store";
import { channelLabel, formatFrom, shortDate, timeOfDay } from "../format";
import { callStatus } from "./CallProgress";
import { Panel } from "./ui";

const accent = { neutral: "border-l-neutral-400", info: "border-l-sky-500", danger: "border-l-red-600", safe: "border-l-emerald-600" };

export function CallList() {
  const { state, dispatch } = useStore();
  const today = new Date().toDateString();
  return (
    <Panel className="flex min-h-0 flex-col p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Maria's calls</h2>
      {state.bundles.length === 0 && <p className="text-neutral-500">No calls yet.</p>}
      <ul className="flex flex-col gap-2 overflow-y-auto">
        {state.bundles.map((bundle) => {
          const { call } = bundle;
          const st = callStatus(bundle);
          const selected = call.id === state.selectedId;
          const live = !call.endedAt;
          const when = new Date(call.startedAt).toDateString() === today ? timeOfDay(call.startedAt) : shortDate(call.startedAt);
          return (
            <li key={call.id}>
              <button
                onClick={() => dispatch({ type: "select", id: call.id })}
                className={`w-full rounded-lg border border-l-4 p-3 text-left transition-colors ${accent[st.tone]} ${
                  selected ? "border-neutral-900 bg-neutral-50 shadow-sm" : "border-neutral-200 hover:bg-neutral-50"
                }`}
              >
                <div className="flex items-center gap-2">
                  {live && <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" title="Live" />}
                  <span className="truncate text-lg font-semibold">{call.contactName ?? formatFrom(call.from)}</span>
                  <span className="ml-auto shrink-0 text-sm text-neutral-500">{live ? "Live" : when}</span>
                </div>
                <div className="mt-0.5 text-sm font-medium text-neutral-800">{st.title}</div>
                <div className="mt-0.5 text-xs text-neutral-500">
                  {channelLabel[call.channel]}
                  {call.knownScamNumber && <span className="font-semibold text-red-700"> · Known scam number</span>}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
