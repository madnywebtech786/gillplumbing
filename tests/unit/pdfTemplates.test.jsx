import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { InvoiceDocument } from "@/lib/pdf/InvoiceDocument";
import { StatementDocument } from "@/lib/pdf/StatementDocument";

const fakeBusinessInfo = {
  name: "Gill Plumbing",
  address: "123 Main St, Calgary, AB",
  phone: "555-010-2000",
  taxId: "GST-123456789",
};

const fakeJobReport = {
  id: "job1",
  jobReportNumber: "JR-000042",
  customerName: "Jordan Alvarez",
  customerPhone: "555-201-8842",
  address: { line1: "482 Birchwood Crescent", city: "Calgary" },
  serviceSnapshot: "Water heater replacement",
  workDate: "2026-12-10",
  status: "SUBMITTED",
  currencyCode: "CAD",
  billedMinor: 45000,
  collectedMinor: 20000,
  balanceMinor: 25000,
  ledger: [
    {
      id: "tx1",
      type: "CHARGE",
      signedAmountMinor: 45000,
      currencyCode: "CAD",
      description: "Water heater replacement",
      paymentMethod: null,
      occurredAt: new Date("2026-12-10T15:30:00Z"),
      recordedByName: "Alex Tech",
    },
    {
      id: "tx2",
      type: "PAYMENT",
      signedAmountMinor: -20000,
      currencyCode: "CAD",
      description: "Deposit",
      paymentMethod: "E_TRANSFER",
      occurredAt: new Date("2026-12-10T16:00:00Z"),
      recordedByName: "Alex Tech",
    },
  ],
};

describe("InvoiceDocument", () => {
  it("renders to a non-empty PDF buffer", async () => {
    const buffer = await renderToBuffer(
      <InvoiceDocument jobReport={fakeJobReport} businessInfo={fakeBusinessInfo} />
    );

    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("renders even when address and businessInfo fields are missing", async () => {
    const minimalReport = { ...fakeJobReport, address: null };
    const minimalBusinessInfo = { name: "Gill Plumbing", address: null, phone: null, taxId: null };

    const buffer = await renderToBuffer(
      <InvoiceDocument jobReport={minimalReport} businessInfo={minimalBusinessInfo} />
    );

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});

const fakeCustomer = {
  customerKey: "cust1",
  name: "Jordan Alvarez",
  phone: "555-201-8842",
  address: { line1: "482 Birchwood Crescent", city: "Calgary" },
  currencyCode: "CAD",
  totalBilledMinor: 90000,
  totalCollectedMinor: 60000,
  totalOutstandingMinor: 30000,
  jobs: [
    { ...fakeJobReport, id: "job1", jobReportNumber: "JR-000042" },
    {
      ...fakeJobReport,
      id: "job2",
      jobReportNumber: "JR-000051",
      billedMinor: 45000,
      collectedMinor: 40000,
      balanceMinor: 5000,
    },
  ],
  combinedLedger: [
    { ...fakeJobReport.ledger[0], jobReportId: "job1", jobReportNumber: "JR-000042" },
    { ...fakeJobReport.ledger[1], jobReportId: "job1", jobReportNumber: "JR-000042" },
    { ...fakeJobReport.ledger[0], id: "tx3", jobReportId: "job2", jobReportNumber: "JR-000051" },
  ],
};

describe("StatementDocument", () => {
  it("renders to a non-empty PDF buffer for a multi-job customer", async () => {
    const buffer = await renderToBuffer(
      <StatementDocument customer={fakeCustomer} businessInfo={fakeBusinessInfo} />
    );

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("renders when the customer has no phone or address on file", async () => {
    const minimalCustomer = { ...fakeCustomer, phone: null, address: null };

    const buffer = await renderToBuffer(
      <StatementDocument customer={minimalCustomer} businessInfo={fakeBusinessInfo} />
    );

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});
