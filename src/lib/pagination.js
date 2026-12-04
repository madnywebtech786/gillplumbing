import "server-only";

export const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

// Parses a raw searchParams.page/pageSize string into safe, bounded
// integers. Never trusts the browser-supplied value directly: a malformed,
// negative, or absurdly large page/pageSize must not reach .skip()/.limit()
// (spec 1.2's "do not trust IDs/roles/... received from the browser" extends
// to any value used to build a database query).
export function parsePaginationParams(params, pageSize = DEFAULT_PAGE_SIZE) {
  const rawPage = Number.parseInt(params?.page, 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawPageSize = Number.parseInt(params?.pageSize, 10);
  const safePageSize =
    Number.isFinite(rawPageSize) && rawPageSize > 0 ? Math.min(rawPageSize, MAX_PAGE_SIZE) : pageSize;

  return { page, pageSize: safePageSize, skip: (page - 1) * safePageSize };
}

// Runs the page query and the matching countDocuments in parallel (same
// filter, so the count reflects exactly the rows the page's Prev/Next
// controls should reason about) and returns the shape list pages need to
// render both the rows and the pager.
//
// `populate`, when given, must always be an array of [path, select] tuples
// - even for a single field - e.g. [["createdBy", "name"]], never a bare
// ["createdBy", "name"] tuple on its own. A bare tuple is indistinguishable
// from "an array containing one tuple-sized populate call" by Array.isArray
// alone, which previously caused query.populate(...) to spread the tuple's
// own two strings as if each were a separate populate call.
export async function paginate(model, filter, { sort, skip, limit, populate, select } = {}) {
  let query = model.find(filter);
  if (select) query = query.select(select);
  if (sort) query = query.sort(sort);
  if (populate) {
    for (const [path, pathSelect] of populate) {
      query = query.populate(path, pathSelect);
    }
  }

  const [items, totalCount] = await Promise.all([
    query.skip(skip).limit(limit).lean(),
    model.countDocuments(filter),
  ]);

  return {
    items,
    totalCount,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
  };
}
