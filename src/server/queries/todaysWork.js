import "server-only";
import { connectToDatabase } from "@/lib/db/mongoose";
import Booking from "@/models/Booking";
import { serializeBooking } from "@/server/queries/bookings";
import { getTodayDayKey, dayKeyRangeToUtc } from "@/lib/dates/business-time";
import { ROLES } from "@/constants/roles";

// Both admin and employee can see all of today's bookings (spec 4.1/4.2 -
// employees see all bookings, not only their own), so there is no
// role-based query narrowing here, only a per-row "assigned to me" flag for
// the employee view, matching EmployeeDashboard's existing precedent in
// src/server/queries/dashboard.js. Cancelled bookings stay visible (spec
// 5.4) - only the calendar feed excludes them.
export async function getTodaysWorkForActor(actor) {
  await connectToDatabase();

  const todayKey = getTodayDayKey();
  const { start: todayStart, end: todayEnd } = dayKeyRangeToUtc(todayKey, todayKey);

  const bookings = await Booking.find({ scheduledStartAt: { $gte: todayStart, $lte: todayEnd } })
    .sort({ scheduledStartAt: 1 })
    .populate("assignedEmployeeIds", "name")
    .populate("createdBy", "name")
    .lean();

  return {
    dayKey: todayKey,
    bookings: bookings.map((booking) => {
      const serialized = serializeBooking(booking);
      return {
        ...serialized,
        isAssignedToActor:
          actor.role !== ROLES.ADMIN &&
          (booking.assignedEmployeeIds ?? []).some((employee) => employee?._id?.toString() === actor.id),
      };
    }),
  };
}
