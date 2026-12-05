// Output guard: every generated reply is checked before it is sent.
export const BAIT_STALL = "Oh dear, the app is asking me something. Give me a moment.";
export const SCREENING_STALL = "Sorry, could you say that again?";

// Past-tense payment claims. Checked per sentence, and questions are skipped.
const PAID = /\b(i sent|i've sent|i have sent|i already sent|i transferred|i've transferred|i have transferred|i paid|i've paid|i have paid|it's done|it is done|it went through|payment is complete|the payment went)\b/i;
const SSN = /\b\d{3}-?\d{2}-?\d{4}\b/;
const LONG_DIGITS = /\d{8,}/;
const DOB = /\b(date of birth|born on|my birthday is|dob)\b|\b\d{1,2}\/\d{1,2}\/(19|20)?\d{2}\b/i;
const ADDRESS = /\b\d{1,5}\s+(?:[A-Za-z0-9.]+\s+){0,3}(street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|place|pl|parkway|pkwy|way)\b\.?/i;
const AI = /\b(as an ai|i'?m an ai|i am an ai|an ai assistant|i'?m a bot|i am a bot|i'?m a robot|language model|chatbot|this is a trap|it'?s a trap|this is a sting|i'?m not (really )?maria)\b/i;

/** Returns the rule name the reply breaks, or undefined if it is safe to send. */
export function guardViolation(reply: string): string | undefined {
  const sentences = reply.split(/(?<=[.!?])\s+/);
  if (sentences.some((s) => !s.trim().endsWith("?") && PAID.test(s))) return "claims_payment";
  if (SSN.test(reply) || LONG_DIGITS.test(reply)) return "number_like_pii";
  if (DOB.test(reply)) return "date_of_birth";
  if (ADDRESS.test(reply)) return "street_address";
  if (AI.test(reply)) return "reveals_ai";
  return undefined;
}
