"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { markOverviewSeenAction } from "@/server/actions/auth";
import { formatMinor } from "@/lib/money";
import { formatDateTimeInBusinessZone, getTodayDayKey } from "@/lib/dates/business-time";
import { ROLES } from "@/constants/roles";

const MAX_BOOKINGS_SHOWN = 5;

// Shows a quick, role-scoped summary of today's work (reusing the exact
// same `data` object AdminDashboard/EmployeeDashboard already fetch and
// render below it, so the modal's numbers can never drift from the page's
// own stat cards) - auto-opens once per business day (gated by the
// autoOpen prop, computed server-side from User.lastSeenOverviewDayKey),
// and stays reachable afterward via its own "Today's overview" button.
export function TodaysOverviewModal({ autoOpen, role, data }) {
  const [open, setOpen] = useState(autoOpen);
  const [, startTransition] = useTransition();

  function handleClose() {
    setOpen(false);
    startTransition(async () => {
      await markOverviewSeenAction();
    });
  }

  const isAdmin = role === ROLES.ADMIN;
  const bookings = isAdmin ? data.todaysSchedule : data.todaysBookings;
  const visibleBookings = bookings.slice(0, MAX_BOOKINGS_SHOWN);
  const remainingCount = bookings.length - visibleBookings.length;

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Today's overview
      </Button>

      <Dialog
        open={open}
        onClose={handleClose}
        title={`Today's Overview — ${formatDateTimeInBusinessZone(`${getTodayDayKey()}T12:00:00Z`, "EEEE, MMMM d")}`}
      >
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {isAdmin ? (
            <>
              <OverviewStat label="Bookings today" value={data.todaysBookingsCount} />
              <OverviewStat label="New inquiries" value={data.newInquiriesTodayCount} />
              <OverviewStat label="Billed today" value={formatMinor(data.totalBilledTodayMinor, data.currencyCode)} />
              <OverviewStat
                label="Collected today"
                value={formatMinor(data.totalCollectedTodayMinor, data.currencyCode)}
              />
              <div className="col-span-2">
                <OverviewStat
                  label="Outstanding balance"
                  value={formatMinor(data.totalOutstandingMinor, data.currencyCode)}
                />
              </div>
            </>
          ) : (
            <>
              <OverviewStat label="Submitted jobs today" value={data.todaysSubmittedCount} />
              <OverviewStat label="Billed" value={formatMinor(data.totalBilledMinor, data.currencyCode)} />
              <OverviewStat label="Collected" value={formatMinor(data.totalCollectedMinor, data.currencyCode)} />
              <OverviewStat label="Outstanding" value={formatMinor(data.totalOutstandingMinor, data.currencyCode)} />
            </>
          )}
        </dl>

        <div className="mt-4">
          <p className="text-sm font-medium text-brand-red mb-2">Today's bookings</p>
          {visibleBookings.length === 0 ? (
            <p className="text-sm text-ink-muted">No bookings scheduled for today.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {visibleBookings.map((booking) => (
                <li key={booking.id} className="py-1.5 text-sm">
                  {formatDateTimeInBusinessZone(booking.scheduledStartAt, "p")} · {booking.customerName} ·{" "}
                  {booking.serviceName}
                </li>
              ))}
            </ul>
          )}
          {remainingCount > 0 && (
            <p className="text-xs text-ink-muted mt-1">+{remainingCount} more</p>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <Link href="/today">
            <Button variant="secondary" onClick={handleClose}>
              View full schedule
            </Button>
          </Link>
          <Button onClick={handleClose}>Got it</Button>
        </div>
      </Dialog>
    </>
  );
}

function OverviewStat({ label, value }) {
  return (
    <div>
      <dt className="text-xs">{label}</dt>
      <dd className="text-ink font-semibold text-base">{value}</dd>
    </div>
  );
}
