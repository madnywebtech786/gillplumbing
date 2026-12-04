import { requireUser } from "@/lib/auth/dal";
import { getTodaysWorkForActor } from "@/server/queries/todaysWork";
import { Table, TableHead, TableBody, TableCell, TableEmptyState } from "@/components/ui/Table";
import { ClickableRow } from "@/components/ui/ClickableRow";
import { Badge } from "@/components/ui/Badge";
import { BOOKING_STATUS_DISPLAY } from "@/lib/status-display";
import { formatDateTimeInBusinessZone } from "@/lib/dates/business-time";
import { ROLES } from "@/constants/roles";

function formatAddress(booking) {
  if (!booking.addressLine1) return "—";
  return booking.addressCity ? `${booking.addressLine1}, ${booking.addressCity}` : booking.addressLine1;
}

export default async function TodaysWorkPage() {
  const actor = await requireUser();
  const { dayKey, bookings } = await getTodaysWorkForActor(actor);

  const columns = [
    "Time",
    "Customer",
    "Phone",
    "Address",
    "Service",
    "Assigned to",
    "Status",
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Today's Work</h1>
        <p className="text-sm text-ink-muted mt-1">
          Every booking scheduled for {formatDateTimeInBusinessZone(`${dayKey}T12:00:00Z`, "EEEE, MMMM d, yyyy")}.
        </p>
      </div>

      <Table>
        <TableHead columns={columns} />
        <TableBody>
          {bookings.length === 0 ? (
            <TableEmptyState colSpan={columns.length} message="No bookings scheduled for today." />
          ) : (
            bookings.map((booking) => (
              <ClickableRow key={booking.id} href={`/bookings/${booking.id}`}>
                <TableCell className="font-medium whitespace-nowrap">
                  {formatDateTimeInBusinessZone(booking.scheduledStartAt, "p")}
                </TableCell>
                <TableCell>{booking.customerName}</TableCell>
                <TableCell>{booking.customerPhone || "—"}</TableCell>
                <TableCell>{formatAddress(booking)}</TableCell>
                <TableCell>{booking.serviceName}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {booking.assignedEmployeeNames.length > 0
                      ? booking.assignedEmployeeNames.join(", ")
                      : "Unassigned"}
                    {actor.role !== ROLES.ADMIN && booking.isAssignedToActor && (
                      <Badge tone="accent">Assigned</Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge tone={BOOKING_STATUS_DISPLAY[booking.status]?.tone}>
                    {BOOKING_STATUS_DISPLAY[booking.status]?.label}
                  </Badge>
                </TableCell>
              </ClickableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
