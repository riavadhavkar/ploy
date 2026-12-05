import { describe, expect, it } from "vitest";
import { guardViolation } from "./guard";

describe("output guard", () => {
  it("catches payment claims", () => {
    expect(guardViolation("Okay dear, I sent it.")).toBe("claims_payment");
    expect(guardViolation("There, it's done.")).toBe("claims_payment");
  });
  it("lets negations and questions through", () => {
    expect(guardViolation("I haven't sent it yet, the app is so slow.")).toBeUndefined();
    expect(guardViolation("Where do I send it?")).toBeUndefined();
    expect(guardViolation("Is it done now?")).toBeUndefined();
  });
  it("catches an SSN-shaped number", () => {
    expect(guardViolation("My number is 123-45-6789.")).toBe("number_like_pii");
  });
  it("catches AI reveals and addresses", () => {
    expect(guardViolation("I'm an AI, sorry.")).toBe("reveals_ai");
    expect(guardViolation("I live at 42 Elm Street.")).toBe("street_address");
  });
  it("passes a normal bait line with a cashtag", () => {
    expect(guardViolation("So that's $HarborviewSecure, dear? Let me find my glasses.")).toBeUndefined();
  });
});
