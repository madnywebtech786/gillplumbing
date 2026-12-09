import { Document, Page, View, Text, Image } from "@react-pdf/renderer";
import { pdfStyles } from "@/lib/pdf/styles";
import { formatMinor } from "@/lib/money";
import { LEDGER_TRANSACTION_TYPE_DISPLAY } from "@/lib/status-display";

function paymentMethodLabel(method) {
  if (!method) return "—";
  return method
    .split("_")
    .map((word) => word[0] + word.slice(1).toLowerCase())
    .join(" ");
}

function formatAddress(address) {
  if (!address?.line1) return null;
  return address.city ? `${address.line1}, ${address.city}` : address.line1;
}

function LedgerTable({ rows }) {
  return (
    <View style={pdfStyles.table}>
      <View style={pdfStyles.tableHeaderRow}>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colDate]}>Date</Text>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colType]}>Type</Text>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colDescription]}>Description</Text>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colMethod]}>Method</Text>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colAmount]}>Amount</Text>
      </View>
      {rows.map((tx) => (
        <View key={tx.id} style={pdfStyles.tableRow}>
          <Text style={[pdfStyles.tableCell, pdfStyles.colDate]}>
            {new Date(tx.occurredAt).toLocaleDateString("en-CA")}
          </Text>
          <Text style={[pdfStyles.tableCell, pdfStyles.colType]}>
            {LEDGER_TRANSACTION_TYPE_DISPLAY[tx.type]?.label ?? tx.type}
          </Text>
          <Text style={[pdfStyles.tableCell, pdfStyles.colDescription]}>{tx.description}</Text>
          <Text style={[pdfStyles.tableCell, pdfStyles.colMethod]}>
            {paymentMethodLabel(tx.paymentMethod)}
          </Text>
          <Text style={[pdfStyles.tableCell, pdfStyles.colAmount]}>
            {formatMinor(tx.signedAmountMinor, tx.currencyCode)}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function InvoiceDocument({ jobReport, businessInfo }) {
  const serviceAddress = formatAddress(jobReport.address);

  return (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <View style={pdfStyles.headerRow}>
          <View>
            <View style={pdfStyles.businessIdentity}>
              {businessInfo.logoDataUri && <Image style={pdfStyles.logo} src={businessInfo.logoDataUri} />}
              <View>
                <Text style={pdfStyles.businessName}>{businessInfo.name}</Text>
                {businessInfo.tagline && <Text style={pdfStyles.tagline}>{businessInfo.tagline}</Text>}
              </View>
            </View>
            {businessInfo.address && <Text style={pdfStyles.mutedText}>{businessInfo.address}</Text>}
            {businessInfo.phone && <Text style={pdfStyles.mutedText}>{businessInfo.phone}</Text>}
            {businessInfo.taxId && <Text style={pdfStyles.mutedText}>Tax ID: {businessInfo.taxId}</Text>}
          </View>
          <View>
            <Text style={pdfStyles.docTitle}>INVOICE</Text>
            <Text style={pdfStyles.docMeta}>{jobReport.jobReportNumber}</Text>
            <Text style={pdfStyles.docMeta}>{jobReport.workDate}</Text>
          </View>
        </View>

        <View style={pdfStyles.card}>
          <Text style={pdfStyles.cardTitle}>Bill to</Text>
          <Text style={pdfStyles.fieldLabel}>Customer</Text>
          <Text style={pdfStyles.fieldValue}>{jobReport.customerName}</Text>
          {jobReport.customerPhone && (
            <>
              <Text style={pdfStyles.fieldLabel}>Phone</Text>
              <Text style={pdfStyles.fieldValue}>{jobReport.customerPhone}</Text>
            </>
          )}
          {serviceAddress && (
            <>
              <Text style={pdfStyles.fieldLabel}>Service address</Text>
              <Text style={pdfStyles.fieldValue}>{serviceAddress}</Text>
            </>
          )}
        </View>

        <View style={pdfStyles.card}>
          <Text style={pdfStyles.cardTitle}>Service</Text>
          <Text style={pdfStyles.fieldValue}>{jobReport.serviceSnapshot}</Text>
        </View>

        <View style={pdfStyles.card}>
          <Text style={pdfStyles.cardTitle}>Summary</Text>
          <View style={pdfStyles.summaryRow}>
            <Text style={pdfStyles.summaryLabel}>Billed</Text>
            <Text style={pdfStyles.summaryValue}>
              {formatMinor(jobReport.billedMinor, jobReport.currencyCode)}
            </Text>
          </View>
          <View style={pdfStyles.summaryRow}>
            <Text style={pdfStyles.summaryLabel}>Collected</Text>
            <Text style={pdfStyles.summaryValue}>
              {formatMinor(jobReport.collectedMinor, jobReport.currencyCode)}
            </Text>
          </View>
          <View style={pdfStyles.summaryRow}>
            <Text style={pdfStyles.summaryLabel}>Outstanding</Text>
            <Text style={pdfStyles.summaryValue}>
              {formatMinor(jobReport.balanceMinor, jobReport.currencyCode)}
            </Text>
          </View>
        </View>

        {jobReport.ledger.length > 0 && (
          <View style={pdfStyles.card}>
            <Text style={pdfStyles.cardTitle}>Transactions</Text>
            <LedgerTable rows={jobReport.ledger} />
          </View>
        )}

        <Text style={pdfStyles.footer}>
          This is an invoice generated by {businessInfo.name}&apos;s internal operations tool.
        </Text>
      </Page>
    </Document>
  );
}
