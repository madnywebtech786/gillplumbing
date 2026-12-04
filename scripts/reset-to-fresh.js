// Wipes all operational data back to a fresh-install state while keeping
// admin accounts and BusinessSettings intact. Intended for resetting a
// dev/staging database between test passes, not for production use.
//
// Deletes: Customer, Inquiry, Booking, JobReport, LedgerTransaction,
// AuditLog, RateLimitAttempt, and any User with role !== "ADMIN".
// Resets: Counter sequences back to 0 (so new bookingNumber/inquiryNumber/
// jobReportNumber/transactionNumber values start at -000001 again).
// Keeps: admin User accounts, BusinessSettings.
//
// Usage: node scripts/reset-to-fresh.js
// Requires explicit confirmation: node scripts/reset-to-fresh.js --yes

require("dotenv").config({ path: ".env" });

async function main() {
  if (!process.argv.includes("--yes")) {
    console.error(
      "This permanently deletes all non-admin data from the database at MONGODB_URI.\n" +
        "Re-run with --yes to confirm: node scripts/reset-to-fresh.js --yes"
    );
    process.exit(1);
  }

  const mongoose = require("mongoose");
  await mongoose.connect(process.env.MONGODB_URI);

  const collectionsToWipe = [
    "customers",
    "inquiries",
    "bookings",
    "jobreports",
    "ledgertransactions",
    "auditlogs",
    "ratelimitattempts",
  ];

  for (const name of collectionsToWipe) {
    const result = await mongoose.connection.collection(name).deleteMany({});
    console.log(`Cleared ${name}: ${result.deletedCount} removed.`);
  }

  const userResult = await mongoose.connection
    .collection("users")
    .deleteMany({ role: { $ne: "ADMIN" } });
  console.log(`Cleared users (non-admin): ${userResult.deletedCount} removed.`);

  const counterResult = await mongoose.connection
    .collection("counters")
    .updateMany({}, { $set: { sequence: 0 } });
  console.log(`Reset counters: ${counterResult.modifiedCount} updated.`);

  const remainingAdmins = await mongoose.connection
    .collection("users")
    .countDocuments({ role: "ADMIN" });
  console.log(`Remaining admin accounts: ${remainingAdmins}`);

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((error) => {
  console.error("Reset failed:", error.message);
  process.exit(1);
});
