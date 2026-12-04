import "server-only";
import { headers } from "next/headers";
import { connectToDatabase } from "@/lib/db/mongoose";
import RateLimitAttempt from "@/models/RateLimitAttempt";

// Best-effort client IP for rate-limit keying. Trusts the platform's own
// forwarding header (set by Vercel/most reverse proxies, not user-supplied
// in that deployment model); falls back to a constant key if unavailable,
// which degrades to a single shared limit rather than no limit at all.
export async function getClientIp() {
  const headerList = await headers();
  const forwardedFor = headerList.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return headerList.get("x-real-ip") || "unknown";
}

// Fixed-window rate limiter: counts attempts for (scope, key) within the
// current windowSeconds-wide window. Returns { allowed, remaining,
// retryAfterSeconds }. Atomic via findOneAndUpdate + $inc, so concurrent
// requests cannot race past the limit.
export async function checkRateLimit(scope, key, { maxAttempts, windowSeconds }) {
  await connectToDatabase();

  const now = new Date();
  const windowMs = windowSeconds * 1000;
  const windowStartsAt = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
  const expiresAt = new Date(windowStartsAt.getTime() + windowMs);

  const existing = await RateLimitAttempt.findOne({ scope, key }).lean();

  // A previous window's document is still present (its TTL hasn't fired
  // yet) - treat it as a fresh window rather than carrying its count over.
  if (existing && existing.windowStartsAt.getTime() < windowStartsAt.getTime()) {
    await RateLimitAttempt.deleteOne({ scope, key, windowStartsAt: existing.windowStartsAt });
  }

  // Two concurrent first-attempts-in-a-window both upserting the same new
  // (scope, key, windowStartsAt) document can race: MongoDB guarantees only
  // one insert wins, and the other gets a duplicate-key error rather than
  // silently retrying. One retry is enough since the second attempt always
  // finds the now-existing document and updates it instead of inserting.
  let updated;
  try {
    updated = await RateLimitAttempt.findOneAndUpdate(
      { scope, key, windowStartsAt },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, returnDocument: "after" }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }
    updated = await RateLimitAttempt.findOneAndUpdate(
      { scope, key, windowStartsAt },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, returnDocument: "after" }
    );
  }

  const allowed = updated.count <= maxAttempts;
  const retryAfterSeconds = allowed ? 0 : Math.ceil((expiresAt.getTime() - now.getTime()) / 1000);

  return {
    allowed,
    remaining: Math.max(0, maxAttempts - updated.count),
    retryAfterSeconds,
  };
}

// Window for sensitive authenticated-admin actions (ledger mutations,
// employee account changes - PRODUCTION_READINESS_PLAN.md §7.1). Wider
// than login's (10/15min) because these are legitimate actions a real
// admin can trigger in a deliberate burst (e.g. processing several
// payments back-to-back, or onboarding a few employees in one sitting);
// the point is to bound a compromised session's blast radius, not to
// throttle ordinary admin work.
const SENSITIVE_ACTION_RATE_LIMIT = { maxAttempts: 30, windowSeconds: 5 * 60 };

// Shared guard for every admin Server Action that performs a
// high-consequence write (ledger mutation or employee account change).
// Keyed by actor.id rather than IP/email (unlike login's limiter) - the
// threat model here is a compromised or malicious *authenticated* session,
// not a pre-auth guesser, so the identity to bound is the account, not the
// network source. Returns the same shape as checkRateLimit; callers check
// `.allowed` and return their own user-facing error, matching every other
// action's existing error-return convention rather than throwing.
export async function checkSensitiveActionRateLimit(scope, actorId) {
  return checkRateLimit(`sensitive-action:${scope}`, actorId, SENSITIVE_ACTION_RATE_LIMIT);
}
