import "server-only";
import { getEmailTransporter, getNotificationRecipient } from "@/lib/email/transport";
import {
  renderBookingCreatedEmail,
  renderBookingConfirmedEmail,
  renderBookingInProgressEmail,
  renderBookingCompletedEmail,
  renderBookingCancelledEmail,
} from "@/lib/email/templates/bookingNotification";
import { BOOKING_STATUS } from "@/constants/statuses";

export const BOOKING_NOTIFICATION_EVENT = {
  CREATED: "CREATED",
  CONFIRMED: "CONFIRMED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
};

const TEMPLATE_BY_EVENT = {
  [BOOKING_NOTIFICATION_EVENT.CREATED]: renderBookingCreatedEmail,
  [BOOKING_NOTIFICATION_EVENT.CONFIRMED]: renderBookingConfirmedEmail,
  [BOOKING_NOTIFICATION_EVENT.IN_PROGRESS]: renderBookingInProgressEmail,
  [BOOKING_NOTIFICATION_EVENT.COMPLETED]: renderBookingCompletedEmail,
  [BOOKING_NOTIFICATION_EVENT.CANCELLED]: renderBookingCancelledEmail,
};

// Maps a booking's new status to the matching notification event - kept
// separate from BOOKING_NOTIFICATION_EVENT itself since SCHEDULED (the
// initial/default status) is reached via the CREATED event, not a status
// transition, and has no "back to scheduled" notification of its own.
const EVENT_BY_STATUS = {
  [BOOKING_STATUS.CONFIRMED]: BOOKING_NOTIFICATION_EVENT.CONFIRMED,
  [BOOKING_STATUS.IN_PROGRESS]: BOOKING_NOTIFICATION_EVENT.IN_PROGRESS,
  [BOOKING_STATUS.COMPLETED]: BOOKING_NOTIFICATION_EVENT.COMPLETED,
  [BOOKING_STATUS.CANCELLED]: BOOKING_NOTIFICATION_EVENT.CANCELLED,
};

export function notificationEventForStatus(status) {
  return EVENT_BY_STATUS[status] ?? null;
}

// Sends the admin booking-notification email for one event. Never throws -
// a failed send must never affect the booking mutation it follows (decided
// explicitly: log and continue, no retry queue, since this is a low-volume
// internal tool and Gmail SMTP has no built-in queuing anyway). Callers
// should invoke this AFTER their own DB write/transaction has committed,
// never from inside one.
export async function sendBookingNotification(event, booking) {
  const renderTemplate = TEMPLATE_BY_EVENT[event];
  if (!renderTemplate) {
    console.error(`sendBookingNotification: unknown event "${event}"`);
    return;
  }

  try {
    const { html, text } = renderTemplate(booking);
    const transporter = getEmailTransporter();
    const recipient = getNotificationRecipient();

    await transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: recipient,
      subject: `[Gill Plumbing] ${subjectForEvent(event, booking)}`,
      html,
      text,
    });
  } catch (error) {
    console.error(`sendBookingNotification: failed to send "${event}" email for booking ${booking?.bookingNumber}`, error);
  }
}

function subjectForEvent(event, booking) {
  const number = booking?.bookingNumber ?? "";
  switch (event) {
    case BOOKING_NOTIFICATION_EVENT.CREATED:
      return `New booking ${number}`;
    case BOOKING_NOTIFICATION_EVENT.CONFIRMED:
      return `Booking ${number} confirmed`;
    case BOOKING_NOTIFICATION_EVENT.IN_PROGRESS:
      return `Booking ${number} in progress`;
    case BOOKING_NOTIFICATION_EVENT.COMPLETED:
      return `Booking ${number} completed`;
    case BOOKING_NOTIFICATION_EVENT.CANCELLED:
      return `Booking ${number} cancelled`;
    default:
      return `Booking ${number} update`;
  }
}
