import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth/dal";
import { getJobReportDetailForActor } from "@/server/queries/jobReports";
import { getBusinessInfoForPdf } from "@/lib/pdf/businessInfo";
import { InvoiceDocument } from "@/lib/pdf/InvoiceDocument";
import { renderToBuffer } from "@react-pdf/renderer";

// Uses getCurrentUser() directly instead of requireUser() - requireUser()
// calls Next's redirect() on failure, which is correct inside a page but
// throws a NEXT_REDIRECT signal inside a Route Handler instead of a clean
// JSON error response. mongoose.isValidObjectId guards a malformed id -
// getJobReportDetailForActor's underlying findById has no such guard, so a
// bad id would otherwise throw a CastError and 500 instead of 404ing.
export async function GET(request, { params }) {
  const actor = await getCurrentUser();
  if (!actor) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { jobReportId } = await params;
  if (!mongoose.isValidObjectId(jobReportId)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const jobReport = await getJobReportDetailForActor(jobReportId, actor);
  if (!jobReport) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const businessInfo = await getBusinessInfoForPdf();
  const buffer = await renderToBuffer(
    <InvoiceDocument jobReport={jobReport} businessInfo={businessInfo} />
  );

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${jobReport.jobReportNumber}.pdf"`,
    },
  });
}
