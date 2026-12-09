import "server-only";

// Resolved light-mode hex values from src/app/globals.css's :root block -
// email HTML can't reference CSS custom properties or Tailwind utility
// classes (most email clients strip <style> blocks or ignore var()), so
// every brand color below is the same hex the app itself uses, copied
// directly rather than re-derived, and always in light mode - an email
// can't know or follow the recipient's OS theme the way the app's own
// prefers-color-scheme handling does, so it always renders on a white
// background for guaranteed readability regardless of mail client theme.
const COLORS = {
  paper: "#f4f7fb",
  paperRaised: "#ffffff",
  ink: "#16214a",
  inkMuted: "#5b6690",
  border: "#dde4f0",
  heading: "#2E3A97",
  accentButton: "#017da9",
  accentSoft: "#DCF3FC",
  success: "#2f7a4f",
  successSoft: "#e1f0e6",
  warning: "#a3791f",
  warningSoft: "#f3ecd9",
  danger: "#B31F24",
  dangerSoft: "#f6dcdd",
  info: "#026f97",
  infoSoft: "#DCF3FC",
};

// Mirrors Badge.jsx's TONE_CLASSES mapping (bg-*-soft + text-* per tone),
// as inline styles instead of Tailwind classes.
const TONE_STYLES = {
  neutral: { bg: COLORS.paperRaised, text: COLORS.inkMuted, border: COLORS.border },
  accent: { bg: COLORS.accentSoft, text: COLORS.accentButton, border: "transparent" },
  success: { bg: COLORS.successSoft, text: COLORS.success, border: "transparent" },
  warning: { bg: COLORS.warningSoft, text: COLORS.warning, border: "transparent" },
  danger: { bg: COLORS.dangerSoft, text: COLORS.danger, border: "transparent" },
  info: { bg: COLORS.infoSoft, text: COLORS.info, border: "transparent" },
};

// Email-safe font stacks (web fonts - Fraunces/IBM Plex Sans per
// src/app/layout.js - are unreliable across mail clients, especially
// Outlook desktop) that land on the same serif-display/sans-body split the
// app itself uses (h1/h2/h3 use font-display, body text uses font-body -
// see globals.css).
const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";
const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Renders the Badge.jsx look (rounded-full soft-tone pill) as a table-based
// email fragment - border-radius/background on a <td> is the one piece of
// that component's styling that survives across mail clients reliably.
export function renderBadge(label, tone = "neutral") {
  const { bg, text, border } = TONE_STYLES[tone] ?? TONE_STYLES.neutral;
  return `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:${bg};color:${text};border:1px solid ${border};font-family:${FONT_BODY};font-size:13px;font-weight:600;line-height:1.4;">${escapeHtml(label)}</span>`;
}

// Renders one Card.jsx-style field row (dt/dd pair) - mirrors the <dl>
// label/value convention used throughout the app's detail pages (e.g.
// src/app/(app)/bookings/[id]/page.jsx), as a two-row table cell since
// <dl>/<dt>/<dd> have inconsistent email-client support.
export function renderField(label, value) {
  return `
    <tr>
      <td style="padding:6px 0;font-family:${FONT_BODY};">
        <div style="font-size:12px;font-weight:600;color:${COLORS.danger};text-transform:none;">${escapeHtml(label)}</div>
        <div style="font-size:15px;color:${COLORS.ink};font-weight:500;margin-top:2px;">${escapeHtml(value)}</div>
      </td>
    </tr>`;
}

// Renders one Card.jsx-style container (rounded, bordered, padded white
// block) around arbitrary inner HTML (typically a table of renderField
// rows), matching Card.jsx's rounded-lg/border-border/bg-paper-raised/p-5.
export function renderCard(title, innerHtml) {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
      <tr>
        <td style="background-color:${COLORS.paperRaised};border:1px solid ${COLORS.border};border-radius:8px;padding:20px;">
          ${title ? `<div style="font-family:${FONT_DISPLAY};font-size:17px;font-weight:600;color:${COLORS.heading};margin:0 0 12px;">${escapeHtml(title)}</div>` : ""}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${innerHtml}
          </table>
        </td>
      </tr>
    </table>`;
}

// Shared page shell every notification template renders into: paper-colored
// background, a heading bar in the app's navy, a content area for the
// template's own cards, and a plain-text footer. Keeping this in one place
// is what keeps every template visually consistent without each one
// re-implementing the header/footer (PRODUCTION_READINESS_PLAN.md-style
// "write it once" reasoning, applied to the request that every template
// share the same look).
export function renderEmailLayout({ preheader, eyebrow, title, bodyHtml }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${COLORS.paper};">
    <!-- Preheader: hidden preview text shown in inbox lists, not in the body itself. -->
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader ?? "")}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${COLORS.paper};padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
            <tr>
              <td style="padding:0 20px 20px;">
                <div style="font-family:${FONT_BODY};font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${COLORS.danger};margin-bottom:6px;">${escapeHtml(eyebrow ?? "Gill Plumbing")}</div>
                <h1 style="margin:0;font-family:${FONT_DISPLAY};font-size:24px;font-weight:600;color:${COLORS.heading};">${escapeHtml(title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 20px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 20px 0;">
                <p style="margin:0;font-family:${FONT_BODY};font-size:12px;color:${COLORS.inkMuted};">
                  This is an automated notification from Gill Plumbing's internal operations tool. Do not reply to this email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export { escapeHtml };
