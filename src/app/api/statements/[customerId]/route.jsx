import { getCurrentUser } from "@/lib/auth/dal";
import { getCustomerDetailForActor } from "@/server/queries/customerBalances";
import { getBusinessInfoForPdf } from "@/lib/pdf/businessInfo";
import { StatementDocument } from "@/lib/pdf/StatementDocument";
import { renderToBuffer } from "@react-pdf/renderer";
import { ROLES } from "@/constants/roles";

// Statements are admin-only, matching the transaction-history page's own
// requireAdmin() gate - checked explicitly rather than calling
// requireAdmin() itself, for the same redirect-vs-JSON reason as the
// invoices route. customerId is not always a Mongo ObjectId - it can also
// be an encoded snapshot key for a customer with no customerId yet
// (src/server/queries/customerBalances.js SNAPSHOT_KEY_PREFIX), so this
// route must not add an isValidObjectId guard; getCustomerDetailForActor
// already handles both shapes and returns null for anything malformed.
export async function GET(request, { params }) {
  const actor = await getCurrentUser();
  if (!actor) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (actor.role !== ROLES.ADMIN) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { customerId } = await params;
  const customer = await getCustomerDetailForActor(customerId);
  if (!customer) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const businessInfo = await getBusinessInfoForPdf();
  const buffer = await renderToBuffer(
    <StatementDocument customer={customer} businessInfo={businessInfo} />
  );

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="statement-${customer.name.replace(/[^a-z0-9]+/gi, "-")}.pdf"`,
    },
  });
}
