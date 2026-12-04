import { describe, expect, it } from "vitest";
import { parsePaginationParams, DEFAULT_PAGE_SIZE } from "@/lib/pagination";

// parsePaginationParams takes raw, browser-supplied strings and must never
// let a malformed/negative/absurd value reach .skip()/.limit() on a
// database query (PRODUCTION_READINESS_PLAN.md §2.1 - page/pageSize are as
// untrusted as any other value from the browser per spec 1.2).
describe("parsePaginationParams", () => {
  it("defaults to page 1 and the default page size when nothing is given", () => {
    expect(parsePaginationParams(undefined)).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, skip: 0 });
    expect(parsePaginationParams({})).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, skip: 0 });
  });

  it("parses valid page/pageSize strings and computes skip correctly", () => {
    expect(parsePaginationParams({ page: "3", pageSize: "20" })).toEqual({ page: 3, pageSize: 20, skip: 40 });
    expect(parsePaginationParams({ page: "1" })).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, skip: 0 });
  });

  it("rejects a zero, negative, or non-numeric page by falling back to 1", () => {
    for (const bad of ["0", "-5", "abc", "", null, undefined, "NaN"]) {
      expect(parsePaginationParams({ page: bad }).page).toBe(1);
    }
  });

  it("caps an absurdly large pageSize instead of allowing an unbounded query", () => {
    const { pageSize } = parsePaginationParams({ pageSize: "999999" });
    expect(pageSize).toBeLessThanOrEqual(200);
  });

  it("rejects a zero/negative/non-numeric pageSize by falling back to the default", () => {
    for (const bad of ["0", "-10", "abc", ""]) {
      expect(parsePaginationParams({ pageSize: bad }).pageSize).toBe(DEFAULT_PAGE_SIZE);
    }
  });

  it("never throws on an array value (from a repeated query param), even when it can't parse to a positive page", () => {
    // Next.js resolves "?page=1&page=2" to { page: ["1", "2"] }. parseInt
    // coerces the array to its joined string form ("1,2") first and parses
    // the leading digits, so this particular case parses to 1 rather than
    // NaN - the real guarantee this test cares about is that an array
    // input is handled at all (no throw), not which number it lands on.
    expect(() => parsePaginationParams({ page: ["1", "2"] })).not.toThrow();
    // An array that can't produce a leading digit must still fall back to 1
    // like any other unparseable input, not throw or produce NaN/negative.
    expect(parsePaginationParams({ page: ["abc", "2"] }).page).toBe(1);
  });
});
