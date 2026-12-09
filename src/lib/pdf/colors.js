// Resolved light-mode hex values from src/app/globals.css's :root block.
// Kept as its own copy (not imported from src/lib/email/layout.js) because
// PDF and email are separate rendering targets that happen to want the same
// palette, not a shared dependency - src/lib/email/layout.js's COLORS is
// module-private for the same reason.
export const PDF_COLORS = {
  paper: "#f4f7fb",
  paperRaised: "#ffffff",
  ink: "#16214a",
  inkMuted: "#5b6690",
  border: "#dde4f0",
  heading: "#2E3A97",
  accentButton: "#017da9",
  accentSoft: "#DCF3FC",
  success: "#2f7a4f",
  warning: "#a3791f",
  danger: "#B31F24",
  info: "#026f97",
};
