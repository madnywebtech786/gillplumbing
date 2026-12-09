import "server-only";
import nodemailer from "nodemailer";

// Cached across invocations the same way connectToDatabase() caches its
// connection (src/lib/db/mongoose.js) - a transporter holds a pooled SMTP
// connection, so it shouldn't be rebuilt on every send.
let cachedTransporter = null;

function buildTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD must be set to send booking notification emails.");
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

export function getEmailTransporter() {
  if (!cachedTransporter) {
    cachedTransporter = buildTransporter();
  }
  return cachedTransporter;
}

export function getNotificationRecipient() {
  const recipient = process.env.NOTIFICATION_EMAIL;
  if (!recipient) {
    throw new Error("NOTIFICATION_EMAIL must be set to send booking notification emails.");
  }
  return recipient;
}
