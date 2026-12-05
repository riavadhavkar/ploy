// Screening and bait replies (DeepSeek). The caller of these applies the timeout fallback and the guard.
import type { Extraction, Turn } from "@ploy/shared";
import { fakeLlm, fakeReply } from "./fakeLlm";
import { DATA_NOTE, formatTranscript, generateText, loadPrompt, MODEL } from "./llm";

function generate(system: string, transcript: Turn[], instruction: string): Promise<string> {
  return generateText({
    model: MODEL,
    system: `${system}\n\n${DATA_NOTE}`,
    input: `${formatTranscript(transcript)}\n\n${instruction}`,
    maxTokens: 1024,
  });
}

export function screeningReply(transcript: Turn[]): Promise<string> {
  if (fakeLlm()) return Promise.resolve(fakeReply("screening", !transcript.some((t) => t.speaker === "assistant")));
  return generate(
    loadPrompt("screen"),
    transcript,
    "Write only the assistant's next line, with no speaker label.",
  );
}

const ASK_ORDER: [keyof Extraction["extracted"], string][] = [
  ["paymentMethod", "the payment method (which app or way to send it)"],
  ["payeeHandle", "the exact payee handle (cashtag, email, phone or wallet)"],
  ["amount", "the exact amount"],
  ["recipientName", "the name the money is going to"],
];

export function baitReply(transcript: Turn[], analysis: Extraction | undefined, firstTurn: boolean): Promise<string> {
  if (fakeLlm()) return Promise.resolve(fakeReply("bait", firstTurn));
  const ex = analysis?.extracted;
  const known = Object.fromEntries(Object.entries(ex ?? {}).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)));
  const next = ASK_ORDER.find(([k]) => ex?.[k] === undefined)?.[1] ?? "nothing new: keep them talking and confirm the details";
  return generate(
    loadPrompt("bait", { extracted: JSON.stringify(known), nextToAsk: next }),
    transcript,
    firstTurn
      ? "Maria has just been put through and picks up the phone. Write only Maria's first line, with no speaker label."
      : "Write only Maria's next line, with no speaker label.",
  );
}
