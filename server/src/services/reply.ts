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

// "Hi, this is Maria's assistant." (and variants) at the start of a reply.
const INTRO = /^\s*(hi|hello)?[,.!]?\s*(this is|i'm|i am)\s+maria['’]s (call )?assistant[.,!]?\s*/i;

export async function screeningReply(transcript: Turn[]): Promise<string> {
  const introduced = transcript.some((t) => t.speaker === "assistant");
  if (fakeLlm()) return fakeReply("screening", !introduced);
  const text = await generate(
    loadPrompt("screen"),
    transcript,
    "Write only the assistant's next line, with no speaker label.",
  );
  // The prompt says to introduce only once; enforce it, since a repeated intro sounds broken.
  if (!introduced) return text;
  const rest = text.replace(INTRO, "").trim();
  return rest ? rest[0].toUpperCase() + rest.slice(1) : text;
}

const ASK_ORDER: [keyof Extraction["extracted"], string][] = [
  ["paymentMethod", "the payment method (which app or way to send it)"],
  ["payeeHandle", "the exact payee handle (cashtag, email, phone or wallet)"],
  ["amount", "the exact amount"],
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
