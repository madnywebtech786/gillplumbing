import "server-only";
import { renderEmailLayout, renderCard, renderField, renderBadge } from "@/lib/email/layout";
import { formatDateTimeInBusinessZone } from "@/lib/dates/business-time";
import { BOOKING_STATUS_DISPLAY } from "@/lib/status-display";

// One shared renderer for every booking notification event - each event
// differs only in eyebrow/title/intro copy and which status badge/tone to
// show, not in overall structure, so the "same theme across every
// template" requirement is enforced by construction rather than by keeping
// five near-duplicate HTML files in sync by hand.
function renderBookingEmail({ eyebrow, title, introHtml, booking, statusOverrideLabel, statusOverrideTone }) {
  const statusDisplay = BOOKING_STATUS_DISPLAY[booking.status] ?? { label: booking.status, tone: "neutral" };
  const badgeLabel = statusOverrideLabel ?? statusDisplay.label;
  const badgeTone = statusOverrideTone ?? statusDisplay.tone;

  const customerFields = [
    renderField("Customer", booking.customerSnapshot?.name ?? "Unknown"),
    renderField("Phone", booking.customerSnapshot?.phone ?? "—"),
  ];
  if (booking.serviceAddressSnapshot?.line1) {
    const city = booking.serviceAddressSnapshot.city ? `, ${booking.serviceAddressSnapshot.city}` : "";
    customerFields.push(renderField("Service address", `${booking.serviceAddressSnapshot.line1}${city}`));
  }

  const jobFields = [
    renderField("Service", booking.serviceName),
    renderField("Scheduled", formatDateTimeInBusinessZone(booking.scheduledStartAt, "PPp")),
  ];
  if (booking.cancelReason) {
    jobFields.push(renderField("Reason", booking.cancelReason));
  }

  const bodyHtml = `
    ${renderCard(
      "Booking",
      `<tr><td style="padding-bottom:10px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:600;color:#16214a;padding-right:10px;">${booking.bookingNumber}</td>
          <td>${renderBadge(badgeLabel, badgeTone)}</td>
        </tr></table>
      </td></tr>
      ${introHtml ? `<tr><td style="padding-bottom:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;color:#5b6690;">${introHtml}</td></tr>` : ""}`
    )}
    ${renderCard("Customer", customerFields.join(""))}
    ${renderCard("Job details", jobFields.join(""))}
  `;

  const html = renderEmailLayout({
    preheader: `${title} — ${booking.bookingNumber}`,
    eyebrow,
    title,
    bodyHtml,
  });

  const text = [
    `${title} — ${booking.bookingNumber}`,
    `Status: ${badgeLabel}`,
    "",
    `Customer: ${booking.customerSnapshot?.name ?? "Unknown"}`,
    `Phone: ${booking.customerSnapshot?.phone ?? "—"}`,
    booking.serviceAddressSnapshot?.line1
      ? `Service address: ${booking.serviceAddressSnapshot.line1}${booking.serviceAddressSnapshot.city ? `, ${booking.serviceAddressSnapshot.city}` : ""}`
      : null,
    "",
    `Service: ${booking.serviceName}`,
    `Scheduled: ${formatDateTimeInBusinessZone(booking.scheduledStartAt, "PPp")}`,
    booking.cancelReason ? `Reason: ${booking.cancelReason}` : null,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return { html, text };
}

export function renderBookingCreatedEmail(booking) {
  return renderBookingEmail({
    eyebrow: "New booking",
    title: "A new booking was scheduled",
    introHtml: "A new booking has just been created and needs your attention if anything looks off.",
    booking,
  });
}

export function renderBookingConfirmedEmail(booking) {
  return renderBookingEmail({
    eyebrow: "Booking confirmed",
    title: "Booking confirmed",
    introHtml: "This booking has been confirmed.",
    booking,
  });
}

export function renderBookingInProgressEmail(booking) {
  return renderBookingEmail({
    eyebrow: "Job in progress",
    title: "Job started",
    introHtml: "Work on this booking is now in progress.",
    booking,
  });
}

export function renderBookingCompletedEmail(booking) {
  return renderBookingEmail({
    eyebrow: "Job completed",
    title: "Booking completed",
    introHtml: "This booking has been marked completed.",
    booking,
  });
}

export function renderBookingCancelledEmail(booking) {
  return renderBookingEmail({
    eyebrow: "Booking cancelled",
    title: "Booking cancelled",
    introHtml: "This booking has been cancelled.",
    booking,
  });
}
