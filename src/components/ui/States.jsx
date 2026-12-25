export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-16 text-center">
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {description && (
        <p className="text-sm text-ink-muted max-w-sm">{description}</p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = "Something went wrong. Please try again." }) {
  return (
    <div className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
      {message}
    </div>
  );
}

export function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-muted">
      <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
      {label}
    </div>
  );
}

function Shimmer({ className = "" }) {
  return <div className={`animate-pulse rounded bg-border/70 ${className}`} />;
}

// Mirrors the page-header + Table shape every list page shares (bookings,
// inquiries, employees, daily-reports, ledger, audit, today). Used as the
// route's loading.jsx so navigation shows this instead of a blank page
// while the server query resolves.
export function TableSkeleton({ columns = 5, rows = 8, withFilters = false }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Shimmer className="h-7 w-40" />
          <Shimmer className="h-4 w-56" />
        </div>
        <Shimmer className="h-9 w-28" />
      </div>

      {withFilters && (
        <div className="flex flex-wrap items-end gap-2">
          <Shimmer className="h-9 w-40" />
          <Shimmer className="h-9 w-40" />
          <Shimmer className="h-9 w-24" />
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-border">
        <div className="border-b border-border bg-paper px-4 py-3">
          <div className="flex gap-6">
            {Array.from({ length: columns }).map((_, i) => (
              <Shimmer key={i} className="h-3 w-20" />
            ))}
          </div>
        </div>
        <div className="divide-y divide-border bg-paper-raised">
          {Array.from({ length: rows }).map((_, row) => (
            <div key={row} className="flex gap-6 px-4 py-4">
              {Array.from({ length: columns }).map((_, col) => (
                <Shimmer key={col} className="h-4 w-20" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Mirrors the dashboard's StatCard row + stacked Card list shape.
export function DashboardSkeleton({ statCards = 6 }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Shimmer className="h-7 w-40" />
        <Shimmer className="h-4 w-56" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {Array.from({ length: statCards }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border bg-paper-raised p-5 flex flex-col gap-3">
            <Shimmer className="h-3 w-20" />
            <Shimmer className="h-7 w-16" />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-paper-raised p-5 flex flex-col gap-4">
        <Shimmer className="h-5 w-48" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Shimmer key={i} className="h-4 w-full" />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, card) => (
          <div key={card} className="rounded-lg border border-border bg-paper-raised p-5 flex flex-col gap-4">
            <Shimmer className="h-5 w-40" />
            {Array.from({ length: 3 }).map((_, i) => (
              <Shimmer key={i} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// Mirrors a detail page's back-link + header + stacked dl/dd Cards shape
// (booking/inquiry/employee/job-report/ledger-customer detail pages).
// maxWidth must match the real page's own container class, or the skeleton
// swaps to real content at a different width and the page jumps.
export function DetailSkeleton({ sections = 3, maxWidth = "max-w-2xl" }) {
  return (
    <div className={`flex flex-col gap-6 ${maxWidth} mx-auto`}>
      <Shimmer className="h-4 w-32" />

      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Shimmer className="h-7 w-44" />
          <Shimmer className="h-4 w-56" />
        </div>
        <Shimmer className="h-6 w-20 rounded-full" />
      </div>

      <div className="flex gap-2">
        <Shimmer className="h-9 w-28" />
        <Shimmer className="h-9 w-28" />
      </div>

      {Array.from({ length: sections }).map((_, section) => (
        <div key={section} className="rounded-lg border border-border bg-paper-raised p-5 flex flex-col gap-4">
          <Shimmer className="h-5 w-32" />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Shimmer className="h-3 w-16" />
                <Shimmer className="h-4 w-28" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
