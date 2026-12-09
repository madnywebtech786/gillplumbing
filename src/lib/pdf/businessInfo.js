import "server-only";
import { readFileSync } from "fs";
import path from "path";
import { connectToDatabase } from "@/lib/db/mongoose";
import BusinessSettings from "@/models/BusinessSettings";

const FALLBACK_BUSINESS_NAME = "Gill Plumbing & Heating Ltd.";
const BUSINESS_TAGLINE = "Commercial & Residential Services";

// Read once at module load and cached in memory - the logo file never
// changes at runtime, and @react-pdf/renderer's Image component needs a
// data URI (not a filesystem path) to render server-side in a Route Handler.
const LOGO_DATA_URI = `data:image/png;base64,${readFileSync(
  path.join(process.cwd(), "public", "logo.png")
).toString("base64")}`;

// "From" block for generated PDFs. Business name comes from the
// BusinessSettings singleton (falls back to a fixed name if it was never
// seeded - a missing settings doc must never block a PDF download).
// Address/phone/taxId come from env vars rather than the DB, matching how
// the notification-email feature added its own env-only config. taxId is
// optional - its line is simply omitted from the PDF when unset.
export async function getBusinessInfoForPdf() {
  await connectToDatabase();
  const settings = await BusinessSettings.findOne({}).lean();

  return {
    name: settings?.businessName ?? FALLBACK_BUSINESS_NAME,
    tagline: BUSINESS_TAGLINE,
    address: process.env.BUSINESS_ADDRESS || null,
    phone: process.env.BUSINESS_PHONE || null,
    taxId: process.env.BUSINESS_TAX_ID || null,
    logoDataUri: LOGO_DATA_URI,
  };
}
