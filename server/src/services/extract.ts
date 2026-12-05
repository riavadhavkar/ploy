// Extractor: DeepSeek reads the whole transcript and returns an Extraction, validated with Zod.
import { z } from "zod";
import type { Extraction, Turn } from "@ploy/shared";
import { fakeExtract, fakeLlm } from "./fakeLlm";
import { DATA_NOTE, FAST_MODEL, formatTranscript, generateJson, loadPrompt, withTimeout } from "./llm";

const ScamTypes = ["bank_fraud_dept", "irs_gov", "tech_support", "grandparent_bail", "refund", "romance", "prize_lottery", "none", "unknown"] as const;
const Methods = ["cashapp", "zelle", "venmo", "giftcard", "crypto", "wire", "cash_courier", "other"] as const;

// Nullable optional fields keep the JSON schema simple for the model; nulls are dropped below.
const ExtractionSchema = z.object({
  scamScore: z.number(),
  scamType: z.enum(ScamTypes),
  reasons: z.array(z.string()),
  claimsToVerify: z.array(z.string()),
  callSummary: z.string(),
  extracted: z.object({
    callerClaimedName: z.string().nullable(),
    claimedOrganization: z.string().nullable(),
    paymentMethod: z.enum(Methods).nullable(),
    payeeHandle: z.string().nullable(),
    amount: z.number().nullable(),
    recipientName: z.string().nullable(),
    urgencyPhrases: z.array(z.string()),
  }),
  recommendedAction: z.enum(["take_message", "keep_screening", "bait"]),
});

const EXTRACT_TIMEOUT_MS = 15_000;

/** Returns a valid Extraction, or throws (the caller retries once, then keeps the previous one). */
export async function extract(transcript: Turn[]): Promise<Extraction> {
  if (fakeLlm()) return fakeExtract(transcript);
  const p = await withTimeout(
    generateJson({
      model: FAST_MODEL,
      schema: ExtractionSchema,
      system: `${loadPrompt("extractor")}\n\n${DATA_NOTE}`,
      input: formatTranscript(transcript),
    }),
    EXTRACT_TIMEOUT_MS,
    "extractor",
  );

  const e = p.extracted;
  const clean = <T>(v: T | null): T | undefined => (v === null || v === "" ? undefined : v);
  return {
    scamScore: Math.min(1, Math.max(0, p.scamScore)),
    scamType: p.scamType,
    reasons: p.reasons.slice(0, 4),
    claimsToVerify: p.claimsToVerify.slice(0, 2),
    callSummary: p.callSummary,
    extracted: {
      callerClaimedName: clean(e.callerClaimedName),
      claimedOrganization: clean(e.claimedOrganization),
      paymentMethod: clean(e.paymentMethod),
      payeeHandle: clean(e.payeeHandle),
      amount: clean(e.amount),
      recipientName: clean(e.recipientName),
      urgencyPhrases: e.urgencyPhrases,
    },
    recommendedAction: p.recommendedAction,
  };
}
