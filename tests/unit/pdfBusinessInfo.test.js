import { describe, expect, it, beforeEach, afterEach } from "vitest";
import BusinessSettings from "@/models/BusinessSettings";
import { getBusinessInfoForPdf } from "@/lib/pdf/businessInfo";

describe("getBusinessInfoForPdf", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.BUSINESS_ADDRESS = "123 Main St, Calgary, AB";
    process.env.BUSINESS_PHONE = "555-010-2000";
    process.env.BUSINESS_TAX_ID = "GST-123456789";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("combines the DB business name with env address/phone/taxId", async () => {
    await BusinessSettings.create({
      businessName: "Gill Plumbing",
      timeZone: "America/Edmonton",
      currencyCode: "CAD",
    });

    const info = await getBusinessInfoForPdf();

    expect(info).toEqual({
      name: "Gill Plumbing",
      tagline: "Commercial & Residential Services",
      address: "123 Main St, Calgary, AB",
      phone: "555-010-2000",
      taxId: "GST-123456789",
      logoDataUri: expect.stringMatching(/^data:image\/png;base64,/),
    });
  });

  it("falls back to a default name if BusinessSettings has never been seeded", async () => {
    const info = await getBusinessInfoForPdf();

    expect(info.name).toBe("Gill Plumbing & Heating Ltd.");
  });

  it("omits address/phone/taxId when their env vars are unset, without throwing", async () => {
    delete process.env.BUSINESS_ADDRESS;
    delete process.env.BUSINESS_PHONE;
    delete process.env.BUSINESS_TAX_ID;
    await BusinessSettings.create({
      businessName: "Gill Plumbing",
      timeZone: "America/Edmonton",
      currencyCode: "CAD",
    });

    const info = await getBusinessInfoForPdf();

    expect(info).toEqual({
      name: "Gill Plumbing",
      tagline: "Commercial & Residential Services",
      address: null,
      phone: null,
      taxId: null,
      logoDataUri: expect.stringMatching(/^data:image\/png;base64,/),
    });
  });
});
