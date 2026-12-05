import { useEffect, useRef, type ComponentType } from "react";
import { formatClock, hostOf, secondsSince, splitArrow } from "../format";
import type { Call, Thought, ThoughtKind } from "../types";
import { IconEar, IconExternal, IconFork, IconGauge, IconKey, IconLink, IconSearch, IconShield, IconTarget } from "./icons";

type KindStyle = {
  label: string;
  Icon: ComponentType<{ size?: number }>;
  node: string;
  labelColor: string;
  body?: string;
  text: string;
};

const KIND: Record<ThoughtKind, KindStyle> = {
  signal: { label: "Heard", Icon: IconEar, node: "bg-raised text-fg ring-line", labelColor: "text-muted", text: "text-[17px]" },
  assessment: { label: "Assessed", Icon: IconGauge, node: "bg-raised text-fg ring-line", labelColor: "text-muted", text: "text-[17px]" },
  decision: { label: "Decided", Icon: IconFork, node: "bg-bait text-ink ring-bait", labelColor: "text-bait", text: "text-[17px] font-semibold" },
  goal: { label: "Goal", Icon: IconTarget, node: "bg-ink text-bait ring-bait", labelColor: "text-bait", text: "text-[17px]" },
  check: { label: "Checked", Icon: IconSearch, node: "bg-raised text-fg ring-line", labelColor: "text-muted", text: "text-[17px]" },
  discovery: {
    label: "Discovered",
    Icon: IconKey,
    node: "bg-bait text-ink ring-bait",
    labelColor: "text-bait",
    body: "rounded-xl bg-bait/12 px-4 py-3 ring-1 ring-inset ring-bait/50 animate-reveal",
    text: "text-xl font-semibold",
  },
  match: {
    label: "Matched",
    Icon: IconLink,
    node: "bg-ink text-scam ring-scam",
    labelColor: "text-scam",
    body: "rounded-xl bg-scam/10 px-4 py-3 ring-1 ring-inset ring-scam/40",
    text: "text-[17px] font-semibold",
  },
  action: {
    label: "Acted",
    Icon: IconShield,
    node: "bg-scam text-ink ring-scam",
    labelColor: "text-scam",
    body: "rounded-xl bg-scam/10 px-4 py-3 ring-1 ring-inset ring-scam/40",
    text: "text-[17px] font-semibold",
  },
};

function ThoughtText({ thought, className }: { thought: Thought; className: string }) {
  const [observed, concluded] = splitArrow(thought.text);
  if (!concluded) return <p className={`leading-snug text-pretty ${className}`}>{thought.text}</p>;
  const scoreUp = thought.kind === "assessment";
  return (
    <p className={`leading-snug text-pretty ${className}`}>
      <span className={scoreUp ? "text-fg" : "text-fg/80"}>{observed}</span>
      <span className="px-2 text-muted" aria-hidden="true">
        →
      </span>
      <span className="sr-only">, so </span>
      <span
        className={`font-semibold ${
          scoreUp ? (Number.parseInt(concluded, 10) >= 80 ? "rounded-md bg-scam px-1.5 font-mono text-ink" : "font-mono text-fg") : "text-fg"
        }`}
      >
        {concluded}
      </span>
    </p>
  );
}

function Entry({ thought, startedAt, last }: { thought: Thought; startedAt: string; last: boolean }) {
  const kind = KIND[thought.kind];
  const Icon = kind.Icon;
  return (
    <li className="relative grid animate-rise grid-cols-[3.25rem_2rem_1fr] gap-x-3">
      <span className="pt-1 text-right font-mono text-sm text-muted tabular-nums">{formatClock(secondsSince(startedAt, thought.at))}</span>
      <span className="relative flex justify-center">
        {!last && <span className="absolute top-8 -bottom-4 w-px bg-line" aria-hidden="true" />}
        <span className={`relative flex size-8 items-center justify-center rounded-full ring-1 ${kind.node}`}>
          <Icon size={16} />
        </span>
      </span>
      <div className={`flex min-w-0 flex-col gap-1 ${kind.body ?? "pt-0.5"}`}>
        <span className={`text-sm font-semibold tracking-wide uppercase ${kind.labelColor}`}>{kind.label}</span>
        <ThoughtText thought={thought} className={kind.text} />
        {thought.detail && thought.kind !== "check" && <p className="text-[15px] leading-relaxed text-muted">{thought.detail}</p>}
        {thought.kind === "check" && thought.detail && (
          <div className="mt-1 flex flex-col gap-1.5 rounded-xl border border-line bg-ink/60 px-3.5 py-2.5">
            <p className="text-[15px] leading-relaxed text-fg">
              <span className="font-semibold">Finding: </span>
              {thought.detail}
            </p>
            {thought.sourceUrl && (
              <a
                href={thought.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-bait underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-bait"
              >
                Source: {hostOf(thought.sourceUrl)}
                <IconExternal size={14} />
              </a>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export function ReasoningStream({ call }: { call: Call }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const count = call.thoughts.length;
  const live = !call.endedAt;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count]);

  return (
    <section aria-labelledby="reasoning-title" className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line bg-surface">
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        <h2 id="reasoning-title" className="text-base font-semibold">
          Agent reasoning
        </h2>
        <span className="ml-auto flex items-center gap-2 font-mono text-sm text-muted">
          {live && <span className="size-2 animate-breathe rounded-full bg-bait" aria-hidden="true" />}
          {count} steps
        </span>
      </header>
      <div ref={scrollRef} className="ploy-scroll min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-5">
        <ol className="flex flex-col gap-4" aria-live="polite" aria-label="Reasoning timeline">
          {call.thoughts.map((thought, i) => (
            <Entry key={`${thought.at}-${i}`} thought={thought} startedAt={call.startedAt} last={i === call.thoughts.length - 1} />
          ))}
        </ol>
      </div>
    </section>
  );
}
