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

function CombinedLedgerTable({ rows }) {
  return (
    <View style={pdfStyles.table}>
      <View style={pdfStyles.tableHeaderRow}>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colDate]}>Date</Text>
        <Text style={[pdfStyles.tableHeaderCell, { width: "14%" }]}>Job</Text>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colType]}>Type</Text>
        <Text style={[pdfStyles.tableHeaderCell, { width: "30%" }]}>Description</Text>
        <Text style={[pdfStyles.tableHeaderCell, pdfStyles.colAmount]}>Amount</Text>
      </View>
      {rows.map((tx) => (
        <View key={tx.id} style={pdfStyles.tableRow}>
          <Text style={[pdfStyles.tableCell, pdfStyles.colDate]}>
            {new Date(tx.occurredAt).toLocaleDateString("en-CA")}
          </Text>
          <Text style={[pdfStyles.tableCell, { width: "14%" }]}>{tx.jobReportNumber}</Text>
          <Text style={[pdfStyles.tableCell, pdfStyles.colType]}>
            {LEDGER_TRANSACTION_TYPE_DISPLAY[tx.type]?.label ?? tx.type}
          </Text>
          <Text style={[pdfStyles.tableCell, { width: "30%" }]}>{tx.description}</Text>
          <Text style={[pdfStyles.tableCell, pdfStyles.colAmount]}>
            {formatMinor(tx.signedAmountMinor, tx.currencyCode)}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function StatementDocument({ customer, businessInfo }) {
  const address = formatAddress(customer.address);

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
            <Text style={pdfStyles.docTitle}>STATEMENT</Text>
            <Text style={pdfStyles.docMeta}>{new Date().toLocaleDateString("en-CA")}</Text>
          </View>
        </View>

        <View style={pdfStyles.card}>
          <Text style={pdfStyles.cardTitle}>Customer</Text>
          <Text style={pdfStyles.fieldLabel}>Name</Text>
          <Text style={pdfStyles.fieldValue}>{customer.name}</Text>
          {customer.phone && (
            <>
              <Text style={pdfStyles.fieldLabel}>Phone</Text>
              <Text style={pdfStyles.fieldValue}>{customer.phone}</Text>
            </>
          )}
          {address && (
            <>
              <Text style={pdfStyles.fieldLabel}>Address</Text>
              <Text style={pdfStyles.fieldValue}>{address}</Text>
            </>
          )}
        </View>

        <View style={pdfStyles.card}>
          <Text style={pdfStyles.cardTitle}>Summary</Text>
          <View style={pdfStyles.summaryRow}>
            <Text style={pdfStyles.summaryLabel}>Total billed</Text>
            <Text style={pdfStyles.summaryValue}>
              {formatMinor(customer.totalBilledMinor, customer.currencyCode)}
            </Text>
          </View>
          <View style={pdfStyles.summaryRow}>
            <Text style={pdfStyles.summaryLabel}>Total collected</Text>
            <Text style={pdfStyles.summaryValue}>
              {formatMinor(customer.totalCollectedMinor, customer.currencyCode)}
            </Text>
          </View>
          <View style={pdfStyles.summaryRow}>
            <Text style={pdfStyles.summaryLabel}>Outstanding</Text>
            <Text style={pdfStyles.summaryValue}>
              {formatMinor(customer.totalOutstandingMinor, customer.currencyCode)}
            </Text>
          </View>
        </View>

        <View style={pdfStyles.card}>
          <Text style={pdfStyles.cardTitle}>Jobs</Text>
          {customer.jobs.map((job) => (
            <View key={job.id} style={pdfStyles.summaryRow}>
              <Text style={pdfStyles.summaryLabel}>
                {job.jobReportNumber} — {job.serviceSnapshot}
              </Text>
              <Text style={pdfStyles.tableCell}>
                {formatMinor(job.balanceMinor, job.currencyCode)} outstanding
              </Text>
            </View>
          ))}
        </View>

        {customer.combinedLedger.length > 0 && (
          <View style={pdfStyles.card}>
            <Text style={pdfStyles.cardTitle}>Transaction history</Text>
            <CombinedLedgerTable rows={customer.combinedLedger} />
          </View>
        )}

        <Text style={pdfStyles.footer}>
          This is a statement generated by {businessInfo.name}&apos;s internal operations tool.
        </Text>
      </Page>
    </Document>
  );
}
