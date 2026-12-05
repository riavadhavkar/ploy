/** Normalizes a caller handle: iMessage emails lowercased, mock:/voice: ids unchanged, phones to +E.164. */
export function normalizePhone(raw: string): string {
  const s = raw.trim();
  if (s.includes("@")) return s.toLowerCase();
  if (s.startsWith("mock:") || s.startsWith("voice:")) return s;
  let digits = s.replace(/\D/g, "");
  if (digits.length === 10) digits = "1" + digits;
  return "+" + digits;
}

/** Normalizes a payee handle into a prefixed key, e.g. "cashtag:harborviewsecure". */
export function normalizePayee(raw: string, method?: string): string {
  const s = raw.trim();
  if (s.startsWith("$") || method === "cashapp") {
    return "cashtag:" + s.toLowerCase().replace(/[$\s-]/g, "");
  }
  if (s.includes("@")) {
    let email = s.toLowerCase().replace(/\s/g, "");
    const at = email.lastIndexOf("@");
    const local = email.slice(0, at);
    const domain = email.slice(at + 1);
    if (domain === "gmail.com") email = local.replace(/\./g, "") + "@" + domain;
    return "email:" + email;
  }
  const digits = s.replace(/\D/g, "");
  const nonSpace = s.replace(/\s/g, "");
  if (digits.length >= 7 && digits.length >= nonSpace.length * 0.6) {
    return "phone:" + digits.slice(-10);
  }
  return "other:" + s.toLowerCase().replace(/\s/g, "");
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** True if two payee keys are equal, or share a prefix, are 6+ chars after it, and differ by one edit. */
export function payeeMatches(a: string, b: string): boolean {
  if (a === b) return true;
  const ia = a.indexOf(":");
  const ib = b.indexOf(":");
  if (ia < 0 || ib < 0) return false;
  if (a.slice(0, ia) !== b.slice(0, ib)) return false;
  const ra = a.slice(ia + 1);
  const rb = b.slice(ib + 1);
  if (ra.length < 6 || rb.length < 6) return false;
  return editDistanceAtMostOne(ra, rb);
}
