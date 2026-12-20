import { describe, expect, it } from "vitest";
import { verifyAndSnapEvidence } from "./evidenceVerification";

describe("verifyAndSnapEvidence", () => {
  it("matches straight versus curly quotes and snaps to verbatim original", () => {
    const original = "The system must display \u201CWelcome back\u201D on login.";
    const result = verifyAndSnapEvidence('display "Welcome back" on login', original);
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe("display \u201CWelcome back\u201D on login");
  });

  it("matches Unicode dash variants and snaps to original", () => {
    const original = "Support real\u2014time updates \u2013 24/7.";
    const result = verifyAndSnapEvidence("Support real-time updates - 24/7", original);
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe("Support real\u2014time updates \u2013 24/7");
  });

  it("handles repeated whitespace and line breaks", () => {
    const original = "Users should\n   be able   to\nregister accounts.";
    const result = verifyAndSnapEvidence(
      "Users should be able to register accounts.",
      original
    );
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe(
      "Users should\n   be able   to\nregister accounts."
    );
  });

  it("handles leading bullets and numbered lists", () => {
    const original = "1. Register account\n- Browse products\n* Track orders";
    const r1 = verifyAndSnapEvidence("Register account", original);
    const r2 = verifyAndSnapEvidence("2. Browse products", original);
    const r3 = verifyAndSnapEvidence("Track orders", original);

    expect(r1).toEqual({ verified: true, snappedQuote: "Register account" });
    expect(r2).toEqual({ verified: true, snappedQuote: "Browse products" });
    expect(r3).toEqual({ verified: true, snappedQuote: "Track orders" });
  });

  it("ignores case differences and snaps to original casing", () => {
    const original = "Payments MUST be Secure.";
    const result = verifyAndSnapEvidence("payments must be secure", original);
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe("Payments MUST be Secure");
  });

  it("ignores trailing punctuation differences", () => {
    const original = "Deliver it ASAP!";
    const result = verifyAndSnapEvidence("Deliver it ASAP.", original);
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe("Deliver it ASAP!");
  });

  it("verifies and snaps quotes split by ellipses", () => {
    const original =
      "Users should be able to register. Guests can browse. Registered users can track orders.";
    const result = verifyAndSnapEvidence(
      "Users should be able to register ... track orders.",
      original
    );
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe(
      "Users should be able to register ... track orders."
    );
  });

  it("verifies quotes spanning two sentences independently when combined", () => {
    const original =
      "Payments must be secure. Extra unrelated sentence. The website should be fast.";
    const result = verifyAndSnapEvidence(
      "Payments must be secure. The website should be fast.",
      original
    );
    expect(result.verified).toBe(true);
    expect(result.snappedQuote).toBe(
      "Payments must be secure. ... The website should be fast."
    );
  });

  it("keeps reworded or nonexistent quotes unverified", () => {
    const original = "Build an online shopping website.";
    const result = verifyAndSnapEvidence(
      "Create an AI-powered blockchain marketplace",
      original
    );
    expect(result.verified).toBe(false);
  });
});
