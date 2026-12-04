import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { getPaginatedBookingsListForActor } from "@/server/queries/bookings";
import { getActiveEmployeesForAssignment } from "@/server/queries/employees";
import { Table, TableHead, TableBody, TableCell, TableEmptyState } from "@/components/ui/Table";
import { ClickableRow } from "@/components/ui/ClickableRow";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FieldWrapper, Select } from "@/components/ui/FormField";
import { Pagination } from "@/components/ui/Pagination";
import { BOOKING_STATUS_DISPLAY } from "@/lib/status-display";
import { formatDateTimeInBusinessZone } from "@/lib/dates/business-time";
import { ALL_BOOKING_STATUSES } from "@/constants/statuses";
import { ROLES } from "@/constants/roles";
import { parsePaginationParams } from "@/lib/pagination";

export default async function BookingsPage({ searchParams }) {
  const actor = await requireUser();
  const params = await searchParams;
  const { page, pageSize } = parsePaginationParams(params);

  const status = params?.status || undefined;
  const employeeId = actor.role === ROLES.ADMIN ? params?.employeeId || undefined : undefined;

  const [{ bookings, totalCount, totalPages }, employees] = await Promise.all([
    getPaginatedBookingsListForActor(actor, { status, employeeId, page, pageSize }),
    actor.role === ROLES.ADMIN ? getActiveEmployeesForAssignment() : Promise.resolve([]),
  ]);

  const columns =
    actor.role === ROLES.ADMIN
      ? ["Booking", "Customer", "Service", "Scheduled", "Assigned to", "Status"]
      : ["Booking", "Customer", "Service", "Scheduled", "Status"];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Bookings</h1>
          <p className="text-sm text-ink-muted mt-1">
            {actor.role === ROLES.ADMIN
              ? "All scheduled jobs across the business."
              : "Jobs assigned to you."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/bookings/calendar">
            <Button variant="secondary">Calendar</Button>
          </Link>
          <Link href="/bookings/new">
            <Button>New booking</Button>
          </Link>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <FieldWrapper label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={params?.status || ""}>
            <option value="">All statuses</option>
            {ALL_BOOKING_STATUSES.map((value) => (
              <option key={value} value={value}>
                {BOOKING_STATUS_DISPLAY[value]?.label ?? value}
              </option>
            ))}
          </Select>
        </FieldWrapper>
        {actor.role === ROLES.ADMIN && (
          <FieldWrapper label="Assigned employee" htmlFor="employeeId">
            <Select id="employeeId" name="employeeId" defaultValue={params?.employeeId || ""}>
              <option value="">All employees</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </Select>
          </FieldWrapper>
        )}
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        {(params?.status || params?.employeeId) && (
          <Link href="/bookings">
            <Button type="button" variant="ghost">
              Clear
            </Button>
          </Link>
        )}
      </form>

      <Table>
        <TableHead columns={columns} />
        <TableBody>
          {bookings.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={
                totalCount === 0 && !status && !employeeId
                  ? "No bookings yet. Create one, or convert an inquiry."
                  : "No bookings match these filters."
              }
            />
          ) : (
            bookings.map((booking) => (
              <ClickableRow key={booking.id} href={`/bookings/${booking.id}`}>
                <TableCell>
                  <Link
                    href={`/bookings/${booking.id}`}
                    className="font-medium hover:text-accent-text"
                  >
                    {booking.bookingNumber}
                  </Link>
                </TableCell>
                <TableCell>{booking.customerName}</TableCell>
                <TableCell>{booking.serviceName}</TableCell>
                <TableCell>
                  {formatDateTimeInBusinessZone(booking.scheduledStartAt, "PPp")}
                </TableCell>
                {actor.role === ROLES.ADMIN && (
                  <TableCell>
                    {booking.assignedEmployeeNames.length > 0
                      ? booking.assignedEmployeeNames.join(", ")
                      : "Unassigned"}
                  </TableCell>
                )}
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

      <Pagination
        basePath="/bookings"
        currentParams={params}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
      />
    </div>
  );
}
