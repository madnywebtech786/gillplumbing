import { StyleSheet } from "@react-pdf/renderer";
import { PDF_COLORS } from "@/lib/pdf/colors";

// react-pdf ships no default font - Helvetica is its one built-in family
// that needs no registration, used here as the body font (closest
// available match to the app's sans-serif stack; registering the app's
// real webfonts would need font files bundled into the serverless function,
// which isn't worth it for a first version of this feature).
export const pdfStyles = StyleSheet.create({
  page: {
    padding: 32,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: PDF_COLORS.ink,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  businessIdentity: {
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    width: 36,
    height: 36,
    marginRight: 10,
  },
  businessName: {
    fontFamily: "Helvetica-Bold",
    fontSize: 16,
    color: PDF_COLORS.heading,
  },
  tagline: {
    fontSize: 9,
    color: PDF_COLORS.danger,
    marginTop: 1,
  },
  mutedText: {
    color: PDF_COLORS.inkMuted,
    fontSize: 9,
    marginTop: 2,
  },
  docTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 18,
    color: PDF_COLORS.heading,
    textAlign: "right",
  },
  docMeta: {
    fontSize: 9,
    color: PDF_COLORS.inkMuted,
    textAlign: "right",
    marginTop: 2,
  },
  card: {
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 4,
    padding: 12,
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    color: PDF_COLORS.heading,
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 8,
    color: PDF_COLORS.inkMuted,
    textTransform: "uppercase",
  },
  fieldValue: {
    fontSize: 10,
    color: PDF_COLORS.ink,
    marginTop: 1,
    marginBottom: 6,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 9,
    color: PDF_COLORS.inkMuted,
  },
  summaryValue: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    color: PDF_COLORS.ink,
  },
  table: {
    marginTop: 6,
  },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.border,
    paddingBottom: 4,
    marginBottom: 4,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.border,
    paddingVertical: 4,
  },
  tableHeaderCell: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: PDF_COLORS.inkMuted,
    textTransform: "uppercase",
  },
  tableCell: {
    fontSize: 9,
    color: PDF_COLORS.ink,
  },
  colDate: { width: "16%" },
  colType: { width: "12%" },
  colDescription: { width: "38%" },
  colAmount: { width: "17%", textAlign: "right" },
  colMethod: { width: "17%" },
  footer: {
    marginTop: 20,
    fontSize: 8,
    color: PDF_COLORS.inkMuted,
    textAlign: "center",
  },
});
