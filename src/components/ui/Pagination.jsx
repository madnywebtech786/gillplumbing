import Link from "next/link";
import { Button } from "@/components/ui/Button";

// Builds the href for a given target page, carrying forward every other
// current search param (filters, date range, etc.) unchanged - Prev/Next
// must not reset whatever the admin had filtered to.
function hrefForPage(basePath, currentParams, targetPage) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(currentParams ?? {})) {
    if (key === "page") continue;
    // Next.js resolves a repeated query param (e.g. "?status=A&status=B") to
    // an array - none of this app's filters are ever intentionally repeated,
    // so take the first value rather than letting URLSearchParams.set
    // silently stringify the whole array into one malformed value.
    const singleValue = Array.isArray(value) ? value[0] : value;
    if (singleValue === undefined || singleValue === null || singleValue === "") continue;
    query.set(key, singleValue);
  }
  if (targetPage > 1) {
    query.set("page", String(targetPage));
  }
  const queryString = query.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

// Server-rendered Prev/Next + "Page X of Y" pager, matching this app's
// existing no-client-JS, searchParams-driven list pages (see audit/ledger
// pages' filter forms) rather than introducing client-side router state.
export function Pagination({ basePath, currentParams, page, totalPages, totalCount }) {
  if (totalPages <= 1) {
    return null;
  }

  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <div className="flex items-center justify-between gap-4 text-sm text-ink-muted">
      <p>
        Page {page} of {totalPages} · {totalCount} total
      </p>
      <div className="flex gap-2">
        {hasPrev ? (
          <Link href={hrefForPage(basePath, currentParams, page - 1)}>
            <Button type="button" variant="secondary" size="sm">
              Previous
            </Button>
          </Link>
        ) : (
          <Button type="button" variant="secondary" size="sm" disabled>
            Previous
          </Button>
        )}
        {hasNext ? (
          <Link href={hrefForPage(basePath, currentParams, page + 1)}>
            <Button type="button" variant="secondary" size="sm">
              Next
            </Button>
          </Link>
        ) : (
          <Button type="button" variant="secondary" size="sm" disabled>
            Next
          </Button>
        )}
      </div>
    </div>
  );
}
