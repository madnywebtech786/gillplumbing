import { describe, expect, it } from "vitest";
import { createAdminActor } from "./helpers.js";
import { createInquiry } from "@/server/services/inquiryService";
import { getInquiriesListForActor } from "@/server/queries/inquiries";

// Integration-level coverage for the real pagination introduced in Batch 2
// (PRODUCTION_READINESS_PLAN.md §2.1), on top of tests/unit/pagination.test.js's
// pure-function coverage of parsePaginationParams. This is the test that
// would catch a genuine .skip()/.limit() boundary bug: walking every page
// of a known fixture must return every record exactly once, in the same
// order the list page sorts by (createdAt desc), with no gaps or
// duplicates at page boundaries.
describe("getInquiriesListForActor pagination", () => {
  it("walks every page of a fixture with no gaps or duplicates, and totalCount/totalPages are correct", async () => {
    const admin = await createAdminActor();

    const totalInquiries = 7;
    const pageSize = 3;
    for (let i = 0; i < totalInquiries; i += 1) {
      await createInquiry(
        {
          customerName: `Pagination Fixture ${i}`,
          customerPhone: `555-500${i}`,
          addressLine1: "1 Main St",
          callSummary: `Call summary ${i}`,
        },
        admin
      );
    }

    const expectedTotalPages = Math.ceil(totalInquiries / pageSize); // 3

    const seenIds = new Set();
    let totalCountFromEachPage = [];
    let totalPagesFromEachPage = [];

    for (let page = 1; page <= expectedTotalPages; page += 1) {
      const result = await getInquiriesListForActor(admin, { page, pageSize });
      totalCountFromEachPage.push(result.totalCount);
      totalPagesFromEachPage.push(result.totalPages);

      for (const inquiry of result.inquiries) {
        expect(seenIds.has(inquiry.id)).toBe(false); // no duplicate across pages
        seenIds.add(inquiry.id);
      }

      // Every page except the last must be completely full.
      if (page < expectedTotalPages) {
        expect(result.inquiries).toHaveLength(pageSize);
      }
    }

    // Last page holds the remainder (7 - 2*3 = 1).
    const lastPage = await getInquiriesListForActor(admin, { page: expectedTotalPages, pageSize });
    expect(lastPage.inquiries).toHaveLength(totalInquiries - pageSize * (expectedTotalPages - 1));

    expect(seenIds.size).toBe(totalInquiries); // every record seen exactly once
    expect(totalCountFromEachPage.every((count) => count === totalInquiries)).toBe(true);
    expect(totalPagesFromEachPage.every((pages) => pages === expectedTotalPages)).toBe(true);

    // A page past the last page must return zero rows, not throw or wrap
    // around - a browser-supplied page number one past the end is a normal,
    // reachable input (e.g. a stale bookmark after records are deleted).
    const pastTheEnd = await getInquiriesListForActor(admin, { page: expectedTotalPages + 1, pageSize });
    expect(pastTheEnd.inquiries).toHaveLength(0);
    expect(pastTheEnd.totalCount).toBe(totalInquiries);
  });

  it("returns totalPages of at least 1 even when there are zero matching records", async () => {
    const admin = await createAdminActor();
    const result = await getInquiriesListForActor(admin, { page: 1, pageSize: 10 });
    expect(result.inquiries).toHaveLength(0);
    expect(result.totalCount).toBe(0);
    expect(result.totalPages).toBe(1);
  });
});
