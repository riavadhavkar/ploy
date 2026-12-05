import { describe, expect, it } from "vitest";
import { normalizePayee, normalizePhone, payeeMatches } from "./normalize";

describe("normalizePayee", () => {
  it("gives one key for cashtag variants", () => {
    const k = normalizePayee("$HarborviewSecure");
    expect(k).toBe("cashtag:harborviewsecure");
    expect(normalizePayee("$harborview secure")).toBe(k);
    expect(normalizePayee("harborview-secure", "cashapp")).toBe(k);
  });

  it("matches gmail addresses with and without dots", () => {
    expect(normalizePayee("Alex.Bail@Gmail.com")).toBe(normalizePayee("alexbail@gmail.com"));
  });

  it("keeps the last 10 digits of a phone payee", () => {
    expect(normalizePayee("+1 (646) 555-0187")).toBe("phone:6465550187");
  });
});

describe("payeeMatches", () => {
  it("absorbs one typo", () => {
    expect(payeeMatches("cashtag:harborviewsecure", "cashtag:harborviewsecur")).toBe(true);
  });
  it("rejects two typos and different prefixes", () => {
    expect(payeeMatches("cashtag:harborviewsecure", "cashtag:harborviewsecu")).toBe(false);
    expect(payeeMatches("cashtag:harborviewsecure", "other:harborviewsecure")).toBe(false);
  });
});

describe("normalizePhone", () => {
  it("normalizes phones, emails and mock ids", () => {
    expect(normalizePhone("(646) 555-0187")).toBe("+16465550187");
    expect(normalizePhone("Ria@iCloud.com ")).toBe("ria@icloud.com");
    expect(normalizePhone("mock:caller-page")).toBe("mock:caller-page");
  });
});
