import { describe, expect, it } from "vitest";
import { createAdminActor, createEmployeeActor } from "./helpers.js";
import { createInquiry, deleteInquiry } from "@/server/services/inquiryService";
import {
  createBooking,
  convertInquiryToBooking,
  deleteBooking,
} from "@/server/services/bookingService";
import { createDraft, createAndSubmitJobReport } from "@/server/services/jobReportService";
import Inquiry from "@/models/Inquiry";
import Booking from "@/models/Booking";
import AuditLog from "@/models/AuditLog";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE } from "@/constants/statuses";

// Hard delete is only offered for records with no financial/relational
// footprint yet: a not-yet-converted inquiry, or a still-SCHEDULED booking
// with no linked job report and no inquiry origin. Anything past that point
// (CONVERTED inquiry, non-SCHEDULED booking, a booking with a job report, a
// booking converted from an inquiry) must go through the existing
// close/cancel/void status-change actions instead - deleting those would
// corrupt the audit trail or dangle a reference from another document.
describe("inquiry hard delete", () => {
  it("admin can delete a NEW inquiry; it is actually gone, with an audit row left behind", async () => {
    const admin = await createAdminActor();
    const inquiry = await createInquiry(
      { customerName: "Nora", customerPhone: "555-4001", addressLine1: "1 Elm St", callSummary: "Leaky tap" },
      admin
    );

    await deleteInquiry(inquiry._id, admin);

    const stored = await Inquiry.findById(inquiry._id);
    expect(stored).toBeNull();

    const auditEntry = await AuditLog.findOne({
      entityId: inquiry._id,
      action: AUDIT_ACTION.INQUIRY_DELETED,
    }).lean();
    expect(auditEntry).not.toBeNull();
    expect(auditEntry.entityType).toBe(AUDIT_ENTITY_TYPE.INQUIRY);
    expect(auditEntry.actorUserId.toString()).toBe(admin.id);
  });

  it("employee cannot delete an inquiry, even their own", async () => {
    const employee = await createEmployeeActor();
    const inquiry = await createInquiry(
      { customerName: "Oscar", customerPhone: "555-4002", addressLine1: "2 Elm St", callSummary: "Clogged drain" },
      employee
    );

    await expect(deleteInquiry(inquiry._id, employee)).rejects.toThrow(/admin/i);

    const stored = await Inquiry.findById(inquiry._id);
    expect(stored).not.toBeNull();
  });

  it("a CONVERTED inquiry cannot be deleted", async () => {
    const admin = await createAdminActor();
    const inquiry = await createInquiry(
      { customerName: "Priya", customerPhone: "555-4003", addressLine1: "3 Elm St", callSummary: "Burst pipe" },
      admin
    );
    await convertInquiryToBooking(
      inquiry._id,
      { serviceName: "Pipe repair", scheduledDate: "2026-12-30", scheduledTime: "09:00" },
      admin
    );

    await expect(deleteInquiry(inquiry._id, admin)).rejects.toThrow(/converted/i);

    const stored = await Inquiry.findById(inquiry._id);
    expect(stored).not.toBeNull();
  });

  it("a CLOSED inquiry can still be deleted (closing is not a protection against delete)", async () => {
    const admin = await createAdminActor();
    const inquiry = await createInquiry(
      { customerName: "Quentin", customerPhone: "555-4004", addressLine1: "4 Elm St", callSummary: "No hot water" },
      admin
    );
    inquiry.status = "CLOSED";
    inquiry.closeReason = "Customer went with another company";
    await inquiry.save();

    await deleteInquiry(inquiry._id, admin);

    const stored = await Inquiry.findById(inquiry._id);
    expect(stored).toBeNull();
  });
});

describe("booking hard delete", () => {
  it("admin can delete a SCHEDULED booking with no job report; it is actually gone, with an audit row left behind", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "Rosa",
        customerPhone: "555-4005",
        addressLine1: "5 Elm St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-30",
        scheduledTime: "10:00",
      },
      admin
    );

    await deleteBooking(booking._id, admin);

    const stored = await Booking.findById(booking._id);
    expect(stored).toBeNull();

    const auditEntry = await AuditLog.findOne({
      entityId: booking._id,
      action: AUDIT_ACTION.BOOKING_DELETED,
    }).lean();
    expect(auditEntry).not.toBeNull();
    expect(auditEntry.entityType).toBe(AUDIT_ENTITY_TYPE.BOOKING);
    expect(auditEntry.actorUserId.toString()).toBe(admin.id);
  });

  it("employee cannot delete a booking", async () => {
    const employee = await createEmployeeActor();
    const booking = await createBooking(
      {
        customerName: "Sam",
        customerPhone: "555-4006",
        addressLine1: "6 Elm St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-30",
        scheduledTime: "10:00",
      },
      employee
    );

    await expect(deleteBooking(booking._id, employee)).rejects.toThrow(/admin/i);

    const stored = await Booking.findById(booking._id);
    expect(stored).not.toBeNull();
  });

  it("a booking with a submitted job report cannot be deleted (submission also auto-completes the booking)", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "Tara",
        customerPhone: "555-4007",
        addressLine1: "7 Elm St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-30",
        scheduledTime: "10:00",
      },
      admin
    );
    await createAndSubmitJobReport(
      {
        source: "BOOKING",
        bookingId: booking._id.toString(),
        serviceSnapshot: "Drain Cleaning",
        workDate: "2026-12-30",
        workSummary: "Cleared the drain",
      },
      admin
    );

    // jobReportService.submitJobReport auto-advances a SCHEDULED/CONFIRMED/
    // IN_PROGRESS booking to COMPLETED, so this is actually rejected by the
    // SCHEDULED-only check below, not the job-report check - both guards
    // agree a booking in this state must never be deleted, which is what
    // this test is really asserting.
    await expect(deleteBooking(booking._id, admin)).rejects.toThrow(/scheduled/i);

    const stored = await Booking.findById(booking._id);
    expect(stored).not.toBeNull();
    expect(stored.status).toBe("COMPLETED");
  });

  it("a booking that already has a draft job report cannot be deleted either", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "Uma",
        customerPhone: "555-4008",
        addressLine1: "8 Elm St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-30",
        scheduledTime: "10:00",
      },
      admin
    );
    await createDraft(
      {
        source: "BOOKING",
        bookingId: booking._id.toString(),
        serviceSnapshot: "Drain Cleaning",
        workDate: "2026-12-30",
      },
      admin
    );

    await expect(deleteBooking(booking._id, admin)).rejects.toThrow(/job report/i);

    const stored = await Booking.findById(booking._id);
    expect(stored).not.toBeNull();
  });

  it("a booking converted from an inquiry cannot be deleted, even while still SCHEDULED", async () => {
    const admin = await createAdminActor();
    const inquiry = await createInquiry(
      { customerName: "Victor", customerPhone: "555-4009", addressLine1: "9 Elm St", callSummary: "New install" },
      admin
    );
    const booking = await convertInquiryToBooking(
      inquiry._id,
      { serviceName: "New Water Heater Install", scheduledDate: "2026-12-30", scheduledTime: "13:00" },
      admin
    );

    await expect(deleteBooking(booking._id, admin)).rejects.toThrow(/inquiry/i);

    const stored = await Booking.findById(booking._id);
    expect(stored).not.toBeNull();
  });

  it("a non-SCHEDULED booking (e.g. CANCELLED) cannot be deleted", async () => {
    const admin = await createAdminActor();
    const booking = await createBooking(
      {
        customerName: "Wendy",
        customerPhone: "555-4010",
        addressLine1: "10 Elm St",
        serviceName: "Drain Cleaning",
        scheduledDate: "2026-12-30",
        scheduledTime: "10:00",
      },
      admin
    );
    booking.status = "CANCELLED";
    await booking.save();

    await expect(deleteBooking(booking._id, admin)).rejects.toThrow(/scheduled/i);

    const stored = await Booking.findById(booking._id);
    expect(stored).not.toBeNull();
  });
});
