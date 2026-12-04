import Link from "next/link";
import { requireAdmin } from "@/lib/auth/dal";
import { getCustomerBalanceSheetForActor } from "@/server/queries/customerBalances";
import { Table, TableHead, TableBody, TableRow, TableCell, TableEmptyState } from "@/components/ui/Table";
import { ClickableRow } from "@/components/ui/ClickableRow";
import { Button } from "@/components/ui/Button";
import { FieldWrapper, Input } from "@/components/ui/FormField";
import { formatMinor } from "@/lib/money";

function formatAddress(address) {
  if (!address?.line1) return "—";
  return address.city ? `${address.line1}, ${address.city}` : address.line1;
}

export default async function LedgerPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const search = (params?.search || "").trim().toLowerCase();

  const allRows = await getCustomerBalanceSheetForActor();
  const rows = search
    ? allRows.filter(
        (row) => row.name.toLowerCase().includes(search) || (row.phone || "").toLowerCase().includes(search)
      )
    : allRows;

  const columns = ["Customer", "Phone", "Address", "Total billed", "Outstanding", "Jobs", ""];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Balance Sheet</h1>
        <p className="text-sm text-ink-muted mt-1">
          Customers who currently owe money. Click a row to view job details, payment history, and record
          payments, extra charges, or adjustments.
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <FieldWrapper label="Search" htmlFor="search">
          <Input
            id="search"
            type="text"
            name="search"
            placeholder="Name or phone"
            defaultValue={params?.search || ""}
            className="w-64"
          />
        </FieldWrapper>
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {params?.search && (
          <Link href="/ledger">
            <Button type="button" variant="ghost">
              Clear
            </Button>
          </Link>
        )}
      </form>

      <Table>
        <TableHead columns={columns} />
        <TableBody>
          {rows.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={
                allRows.length === 0
                  ? "No outstanding balances. All customers are paid in full."
                  : "No customers match your search."
              }
            />
          ) : (
            rows.map((row) => (
              <ClickableRow key={row.customerKey} href={`/ledger/${row.customerKey}`}>
                <TableCell className="font-medium">{row.name}</TableCell>
                <TableCell>{row.phone || "—"}</TableCell>
                <TableCell>{formatAddress(row.address)}</TableCell>
                <TableCell>{formatMinor(row.totalBilledMinor, row.currencyCode)}</TableCell>
                <TableCell className="font-medium text-brand-red">
                  {formatMinor(row.totalOutstandingMinor, row.currencyCode)}
                </TableCell>
                <TableCell>{row.jobCount === 1 ? "1 job" : `${row.jobCount} jobs`}</TableCell>
                <TableCell>
                  <Link href={`/ledger/${row.customerKey}`}>
                    <Button type="button" variant="secondary" size="sm">
                      View / Edit
                    </Button>
                  </Link>
                </TableCell>
              </ClickableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
