import { describe, expect, it } from "vitest";
import { createBookingSchema, convertInquiryToBookingSchema } from "@/lib/validation/booking";
import { jobReportSchema } from "@/lib/validation/jobReport";
import { OTHER_SERVICE_VALUE } from "@/constants/services";

// Covers the "Other" service dropdown option: the employee picks "Other"
// and types the real service name, which must resolve to the same
// serviceName/serviceSnapshot string a catalog pick would produce - no
// downstream consumer should ever see the __OTHER__ sentinel.
describe("Other service dropdown option", () => {
  it("createBookingSchema resolves a trimmed Other value into serviceName", () => {
    const result = createBookingSchema.safeParse({
      customerName: "Test Customer",
      customerPhone: "555-0100",
      addressLine1: "1 Main St",
      serviceName: OTHER_SERVICE_VALUE,
      serviceNameOther: "  Sump pump install  ",
      scheduledDate: "2026-12-23",
      scheduledTime: "10:00",
    });
    expect(result.success).toBe(true);
    expect(result.data.serviceName).toBe("Sump pump install");
    expect(result.data.serviceNameOther).toBeUndefined();
  });

  it("createBookingSchema rejects Other with no text, anchored on serviceNameOther", () => {
    const result = createBookingSchema.safeParse({
      customerName: "Test Customer",
      customerPhone: "555-0100",
      addressLine1: "1 Main St",
      serviceName: OTHER_SERVICE_VALUE,
      serviceNameOther: "   ",
      scheduledDate: "2026-12-23",
      scheduledTime: "10:00",
    });
    expect(result.success).toBe(false);
    expect(result.error.issues[0].path).toEqual(["serviceNameOther"]);
  });

  it("createBookingSchema still rejects an arbitrary non-catalog, non-Other serviceName", () => {
    const result = createBookingSchema.safeParse({
      customerName: "Test Customer",
      customerPhone: "555-0100",
      addressLine1: "1 Main St",
      serviceName: "Totally Made Up Service",
      scheduledDate: "2026-12-23",
      scheduledTime: "10:00",
    });
    expect(result.success).toBe(false);
    expect(result.error.issues[0].path).toEqual(["serviceName"]);
  });

  it("createBookingSchema ignores serviceNameOther when a catalog service is picked", () => {
    const result = createBookingSchema.safeParse({
      customerName: "Test Customer",
      customerPhone: "555-0100",
      addressLine1: "1 Main St",
      serviceName: "Drain Cleaning",
      serviceNameOther: "should be ignored",
      scheduledDate: "2026-12-23",
      scheduledTime: "10:00",
    });
    expect(result.success).toBe(true);
    expect(result.data.serviceName).toBe("Drain Cleaning");
    expect(result.data.serviceNameOther).toBeUndefined();
  });

  it("convertInquiryToBookingSchema supports Other after being derived via .omit()", () => {
    const result = convertInquiryToBookingSchema.safeParse({
      serviceName: OTHER_SERVICE_VALUE,
      serviceNameOther: "Custom gas line reroute",
      scheduledDate: "2026-12-23",
      scheduledTime: "10:00",
    });
    expect(result.success).toBe(true);
    expect(result.data.serviceName).toBe("Custom gas line reroute");
    expect(result.data.customerName).toBeUndefined();
  });

  it("jobReportSchema resolves Other serviceSnapshot alongside the existing source superRefine", () => {
    const result = jobReportSchema.safeParse({
      source: "MANUAL",
      customerName: "Jane Doe",
      serviceSnapshot: OTHER_SERVICE_VALUE,
      serviceSnapshotOther: "Backflow preventer test",
      workDate: "2026-12-23",
    });
    expect(result.success).toBe(true);
    expect(result.data.serviceSnapshot).toBe("Backflow preventer test");
  });

  it("jobReportSchema reports both a blank Other value and a missing MANUAL customerName together", () => {
    const result = jobReportSchema.safeParse({
      source: "MANUAL",
      serviceSnapshot: OTHER_SERVICE_VALUE,
      workDate: "2026-12-23",
    });
    expect(result.success).toBe(false);
    const paths = result.error.issues.map((issue) => issue.path[0]);
    expect(paths).toContain("serviceSnapshotOther");
    expect(paths).toContain("customerName");
  });

  it("jobReportSchema still requires bookingId for BOOKING source regardless of serviceSnapshot", () => {
    const result = jobReportSchema.safeParse({
      source: "BOOKING",
      serviceSnapshot: "Furnace Repair",
      workDate: "2026-12-23",
    });
    expect(result.success).toBe(false);
    expect(result.error.issues[0].path).toEqual(["bookingId"]);
  });

  // serviceNameOther/serviceSnapshotOther's <Input> only mounts in the DOM
  // when "Other" is selected, so formData.get() returns null (the field
  // genuinely isn't in the submission), not "" - this must be normalized to
  // undefined by the server action before reaching the schema (same
  // null-vs-undefined gotcha documented in jobReports.js's
  // readJobReportFields). Passing raw null here (bypassing that
  // normalization) is what a regression in that normalization would look
  // like, so these assert the schema's actual contract, independent of the
  // action-layer fix.
  it("createBookingSchema: a catalog pick with serviceNameOther left as undefined still succeeds", () => {
    const result = createBookingSchema.safeParse({
      customerName: "Test Customer",
      customerPhone: "555-0100",
      addressLine1: "1 Main St",
      serviceName: "Drain Cleaning",
      serviceNameOther: undefined,
      scheduledDate: "2026-12-23",
      scheduledTime: "10:00",
    });
    expect(result.success).toBe(true);
    expect(result.data.serviceName).toBe("Drain Cleaning");
  });

  it("jobReportSchema: a catalog pick with serviceSnapshotOther left as undefined still succeeds", () => {
    const result = jobReportSchema.safeParse({
      source: "MANUAL",
      customerName: "Jane Doe",
      serviceSnapshot: "Furnace Repair",
      serviceSnapshotOther: undefined,
      workDate: "2026-12-23",
    });
    expect(result.success).toBe(true);
    expect(result.data.serviceSnapshot).toBe("Furnace Repair");
  });
});
