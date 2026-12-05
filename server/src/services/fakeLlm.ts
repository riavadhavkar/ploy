// PLOY_FAKE_LLM=1: deterministic stand-ins for the DeepSeek calls, for dev and rehearsal without API keys.
// Never used when the flag is off.
import type { Extraction, Turn } from "@ploy/shared";

export const fakeLlm = () => process.env.PLOY_FAKE_LLM === "1";

export function fakeExtract(transcript: Turn[]): Extraction {
  const caller = transcript.filter((t) => t.speaker === "caller").map((t) => t.text).join(" ");
  const has = (re: RegExp) => re.test(caller);
  const bank = has(/\b(bank|fraud department|irs)\b/i);
  const money = has(/\b(send|move|transfer)\b.*\$?\d|cash app|zelle|gift card|secure (holding )?account/i);
  const pressure = has(/urgent|frozen|right now|don't tell/i);
  const cashtag = caller.match(/\$[A-Za-z][A-Za-z0-9_-]{2,}/g)?.at(-1);
  const amount = caller.match(/send \$([\d,]+)/i)?.[1];
  const score = bank && money && pressure ? 0.95 : bank && (money || pressure) ? 0.6 : bank ? 0.4 : 0.1;
  return {
    scamScore: score,
    scamType: bank ? "bank_fraud_dept" : "none",
    reasons: [bank && "Claims to be the bank's fraud team", pressure && "Urgent pressure and secrecy", money && "Asked to move money"].filter(
      (r): r is string => !!r,
    ),
    claimsToVerify: money ? ["Banks ask customers to move money to a secure account to protect it."] : [],
    callSummary: bank ? "Caller claiming to be Harborview Bank's fraud department." : "CVS Pharmacy: prescription ready for pickup.",
    extracted: {
      callerClaimedName: caller.match(/this is (\w+)/i)?.[1],
      claimedOrganization: bank ? "Harborview Bank" : caller.match(/this is (CVS Pharmacy)/i)?.[1],
      paymentMethod: has(/cash app/i) ? "cashapp" : undefined,
      payeeHandle: cashtag,
      amount: amount ? Number(amount.replace(/,/g, "")) : undefined,
      urgencyPhrases: [],
    },
    recommendedAction: score >= 0.8 ? "bait" : !bank && transcript.length > 0 ? "take_message" : "keep_screening",
  };
}

export function fakeReply(mode: "screening" | "bait", firstTurn: boolean): string {
  if (mode === "screening") return firstTurn ? "Hi, this is Maria's assistant. What's this about?" : "Can you tell me a bit more about why you're calling?";
  return firstTurn ? "Hello? This is Maria. Oh my, is something wrong with my account?" : "Oh dear, how exactly do I send it? Can you spell that for me?";
}
