import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Guards against the specific way §7.1 (PRODUCTION_READINESS_PLAN.md) could
// silently regress: checkSensitiveActionRateLimit's own logic is correct
// (sensitiveActionRateLimit.test.js) but a future edit to an action file
// could remove the call to it without any other test failing, since the
// action would still work fine for a normal, non-abusive caller. Asserts
// every named exported Server Action still calls the guard at all, not
// that its rate-limiting behavior is correct (that's the other test file's
// job) - a cheap source-level tripwire, not a replacement for it.
function readSource(relativePath) {
  return readFileSync(fileURLToPath(new URL(`../../${relativePath}`, import.meta.url)), "utf8");
}

describe("sensitive Server Actions call checkSensitiveActionRateLimit", () => {
  it("every ledger-mutating action in src/server/actions/ledger.js is guarded", () => {
    const source = readSource("src/server/actions/ledger.js");
    const actionNames = [
      "addPaymentAction",
      "addChargeAction",
      "addAdjustmentAction",
      "recordRefundAction",
      "reverseTransactionAction",
    ];

    for (const name of actionNames) {
      const start = source.indexOf(`export async function ${name}(`);
      expect(start, `${name} not found`).toBeGreaterThanOrEqual(0);
      const nextExportStart = source.indexOf("export async function", start + 1);
      const body = source.slice(start, nextExportStart === -1 ? undefined : nextExportStart);
      expect(body.includes("checkSensitiveActionRateLimit"), `${name} does not call the rate-limit guard`).toBe(true);
    }
  });

  it("every account-affecting action in src/server/actions/employees.js is guarded", () => {
    const source = readSource("src/server/actions/employees.js");
    const actionNames = [
      "createEmployeeAction",
      "deactivateEmployeeAction",
      "reactivateEmployeeAction",
      "updateEmployeeAction",
    ];

    for (const name of actionNames) {
      const start = source.indexOf(`export async function ${name}(`);
      expect(start, `${name} not found`).toBeGreaterThanOrEqual(0);
      const nextExportStart = source.indexOf("export async function", start + 1);
      const body = source.slice(start, nextExportStart === -1 ? undefined : nextExportStart);
      expect(body.includes("checkSensitiveActionRateLimit"), `${name} does not call the rate-limit guard`).toBe(true);
    }
  });
});
