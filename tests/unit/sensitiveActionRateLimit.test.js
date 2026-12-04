import { describe, expect, it } from "vitest";
import { checkSensitiveActionRateLimit } from "@/server/services/rateLimitService";

// Covers the checkSensitiveActionRateLimit wrapper itself
// (PRODUCTION_READINESS_PLAN.md §7.1) - checkRateLimit's own window/race
// correctness is already covered by rateLimit.test.js, so this only checks
// the wrapper's own contract: per-actor keying and its configured window.
describe("checkSensitiveActionRateLimit", () => {
  it("allows up to 30 attempts per actor within the window, then blocks", async () => {
    const actorId = `actor-${Date.now()}-a`;
    for (let i = 0; i < 30; i += 1) {
      const result = await checkSensitiveActionRateLimit("test-action", actorId);
      expect(result.allowed).toBe(true);
    }
    const blocked = await checkSensitiveActionRateLimit("test-action", actorId);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks each actor independently, so one actor's usage never blocks another", async () => {
    const actorA = `actor-${Date.now()}-b`;
    const actorB = `actor-${Date.now()}-c`;

    for (let i = 0; i < 30; i += 1) {
      await checkSensitiveActionRateLimit("test-action-shared", actorA);
    }
    const blockedA = await checkSensitiveActionRateLimit("test-action-shared", actorA);
    const allowedB = await checkSensitiveActionRateLimit("test-action-shared", actorB);

    expect(blockedA.allowed).toBe(false);
    expect(allowedB.allowed).toBe(true);
  });

  it("tracks each action scope independently for the same actor", async () => {
    const actorId = `actor-${Date.now()}-d`;

    for (let i = 0; i < 30; i += 1) {
      await checkSensitiveActionRateLimit("addPayment", actorId);
    }
    const blockedPayment = await checkSensitiveActionRateLimit("addPayment", actorId);
    const allowedCharge = await checkSensitiveActionRateLimit("addCharge", actorId);

    expect(blockedPayment.allowed).toBe(false);
    expect(allowedCharge.allowed).toBe(true);
  });
});
