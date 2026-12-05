import type { ReactNode } from "react";

export const Panel = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <section className={`bg-white border border-neutral-200 rounded-lg ${className}`}>{children}</section>
);

export const Label = ({ children }: { children: ReactNode }) => <div className="text-sm text-neutral-500">{children}</div>;

export const Chip = ({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "live" | "scam" | "dark" | "persona" }) => {
  const tones = {
    plain: "bg-neutral-100 text-neutral-700",
    live: "bg-red-50 text-red-700",
    scam: "bg-red-700 text-white",
    dark: "bg-neutral-900 text-white",
    persona: "bg-violet-700 text-white",
  };
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium ${tones[tone]}`}>{children}</span>;
};
