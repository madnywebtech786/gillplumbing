import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { getCustomerDetailForActor } from "@/server/queries/customerBalances";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, TableHead, TableBody, TableRow, TableCell, TableEmptyState } from "@/components/ui/Table";
import { AddPaymentDialog } from "@/components/forms/AddPaymentDialog";
import { AddChargeDialog } from "@/components/forms/AddChargeDialog";
import { AddAdjustmentDialog } from "@/components/forms/AddAdjustmentDialog";
import { RecordRefundDialog } from "@/components/forms/RecordRefundDialog";
import { ReverseTransactionDialog } from "@/components/forms/ReverseTransactionDialog";
import { JOB_REPORT_STATUS_DISPLAY, LEDGER_TRANSACTION_TYPE_DISPLAY } from "@/lib/status-display";
import { formatMinor } from "@/lib/money";
import { formatDateTimeInBusinessZone } from "@/lib/dates/business-time";
import { JOB_REPORT_STATUS } from "@/constants/statuses";

function formatAddress(address) {
  if (!address?.line1) return "—";
  return address.city ? `${address.line1}, ${address.city}` : address.line1;
}

export default async function CustomerLedgerDetailPage({ params }) {
  await requireAdmin();
  const { customerId } = await params;

  const customer = await getCustomerDetailForActor(customerId);
  if (!customer) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href="/ledger" className="text-sm text-ink-muted hover:text-ink">
        ← Back to balance sheet
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{customer.name}</h1>
          <p className="text-sm text-ink-muted mt-1">
            {customer.phone || "No phone on file"} · {formatAddress(customer.address)}
          </p>
          <a
            href={`/api/statements/${customer.customerKey}`}
            className="text-sm font-medium text-accent-text hover:underline mt-2 inline-block"
          >
            Download statement (PDF)
          </a>
        </div>
        <Card className="text-right">
          <p className="text-sm text-ink-muted">Outstanding balance</p>
          <p className="font-display text-3xl font-semibold text-brand-red mt-1">
            {formatMinor(customer.totalOutstandingMinor, customer.currencyCode)}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <p className="text-sm text-ink-muted">Total billed</p>
          <p className="font-display text-xl font-semibold text-ink mt-1">
            {formatMinor(customer.totalBilledMinor, customer.currencyCode)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-ink-muted">Total collected</p>
          <p className="font-display text-xl font-semibold text-ink mt-1">
            {formatMinor(customer.totalCollectedMinor, customer.currencyCode)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-ink-muted">Outstanding</p>
          <p className="font-display text-xl font-semibold text-ink mt-1">
            {formatMinor(customer.totalOutstandingMinor, customer.currencyCode)}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Jobs"
          description="Each job report's own bill. Add payments, extra work, or adjustments per job."
        />
        <Table>
          <TableHead columns={["Job ID", "Service", "Work date", "Status", "Billed", "Collected", "Outstanding", "Actions"]} />
          <TableBody>
            {customer.jobs.map((job) => {
              const canAct = job.status === JOB_REPORT_STATUS.SUBMITTED && job.balanceMinor > 0;
              return (
                <TableRow key={job.id}>
                  <TableCell>
                    <Link href={`/daily-reports/${job.id}`} className="hover:text-accent-text font-medium">
                      {job.jobReportNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{job.serviceSnapshot}</TableCell>
                  <TableCell>{job.workDate}</TableCell>
                  <TableCell>
                    <Badge tone={JOB_REPORT_STATUS_DISPLAY[job.status]?.tone}>
                      {JOB_REPORT_STATUS_DISPLAY[job.status]?.label}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatMinor(job.billedMinor, job.currencyCode)}</TableCell>
                  <TableCell>{formatMinor(job.collectedMinor, job.currencyCode)}</TableCell>
                  <TableCell className="font-medium">{formatMinor(job.balanceMinor, job.currencyCode)}</TableCell>
                  <TableCell>
                    {canAct && (
                      <div className="flex flex-wrap gap-2">
                        <AddPaymentDialog
                          jobReportId={job.id}
                          customerKey={customer.customerKey}
                          outstandingBalanceMinor={job.balanceMinor}
                          currencyCode={job.currencyCode}
                        />
                        <AddChargeDialog
                          jobReportId={job.id}
                          customerKey={customer.customerKey}
                          outstandingBalanceMinor={job.balanceMinor}
                          currencyCode={job.currencyCode}
                        />
                        <AddAdjustmentDialog jobReportId={job.id} customerKey={customer.customerKey} />
                        <RecordRefundDialog jobReportId={job.id} customerKey={customer.customerKey} />
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      <Card>
        <CardHeader title="Transaction history" description="Every ledger entry across all of this customer's jobs, in order." />
        {customer.combinedLedger.length === 0 ? (
          <Table>
            <TableHead columns={["Ledger"]} />
            <TableBody>
              <TableEmptyState colSpan={1} message="No ledger transactions yet." />
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHead columns={["Date", "Job", "Type", "Description", "Amount", "Recorded by", "Actions"]} />
            <TableBody>
              {customer.combinedLedger.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell>{formatDateTimeInBusinessZone(tx.occurredAt, "PPp")}</TableCell>
                  <TableCell>
                    <Link href={`/daily-reports/${tx.jobReportId}`} className="hover:text-accent-text">
                      {tx.jobReportNumber}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge tone={LEDGER_TRANSACTION_TYPE_DISPLAY[tx.type]?.tone}>
                      {LEDGER_TRANSACTION_TYPE_DISPLAY[tx.type]?.label}
                    </Badge>
                    {tx.isReversed && (
                      <Badge tone="neutral" className="ml-1">
                        Reversed
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{tx.description}</TableCell>
                  <TableCell>{formatMinor(tx.signedAmountMinor, tx.currencyCode)}</TableCell>
                  <TableCell>{tx.recordedByName}</TableCell>
                  <TableCell>
                    {!tx.isReversed && tx.type !== "REVERSAL" && (
                      <ReverseTransactionDialog
                        transactionId={tx.id}
                        jobReportId={tx.jobReportId}
                        customerKey={customer.customerKey}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
