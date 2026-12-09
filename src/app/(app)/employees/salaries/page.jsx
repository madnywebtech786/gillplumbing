import Link from "next/link";
import { requireAdmin } from "@/lib/auth/dal";
import { listSalaryPaymentsForActor } from "@/server/queries/salaryPayments";
import { getEmployeesList } from "@/server/queries/employees";
import { Table, TableHead, TableBody, TableRow, TableCell, TableEmptyState } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { FieldWrapper, Select } from "@/components/ui/FormField";
import { DatePicker } from "@/components/ui/DatePicker";
import { Pagination } from "@/components/ui/Pagination";
import { PaySalaryDialog } from "@/components/forms/PaySalaryDialog";
import { formatMinor } from "@/lib/money";
import { formatDateTimeInBusinessZone } from "@/lib/dates/business-time";
import { parsePaginationParams } from "@/lib/pagination";

export default async function SalariesPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const { page, pageSize } = parsePaginationParams(params);

  const startDate = params?.startDate ? new Date(`${params.startDate}T00:00:00Z`) : undefined;
  const endDate = params?.endDate ? new Date(`${params.endDate}T23:59:59Z`) : undefined;
  const hasActiveFilters = Boolean(params?.employeeId || params?.startDate || params?.endDate);

  const [employees, { entries, totalCount, totalPages }] = await Promise.all([
    getEmployeesList(),
    listSalaryPaymentsForActor({
      employeeId: params?.employeeId || undefined,
      startDate,
      endDate,
      page,
      pageSize,
    }),
  ]);

  const columns = ["Date", "Employee", "Amount", "Recorded by", "Note"];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Salaries</h1>
          <p className="text-sm text-ink-muted mt-1">History of salary payments across the business.</p>
        </div>
        <PaySalaryDialog employees={employees} />
      </div>

      <div className="inline-flex rounded-lg border border-border overflow-hidden text-sm w-fit">
        <Link href="/employees" className="px-3 py-1.5 font-medium bg-paper-raised text-ink-muted hover:text-ink">
          Employees
        </Link>
        <span className="px-3 py-1.5 font-medium bg-accent-button text-white shadow-sm">Salaries</span>
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <FieldWrapper label="Employee" htmlFor="employeeId">
          <Select id="employeeId" name="employeeId" defaultValue={params?.employeeId || ""}>
            <option value="">All employees</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </Select>
        </FieldWrapper>
        <FieldWrapper label="From" htmlFor="startDate">
          <DatePicker id="startDate" name="startDate" defaultValue={params?.startDate || ""} />
        </FieldWrapper>
        <FieldWrapper label="To" htmlFor="endDate">
          <DatePicker id="endDate" name="endDate" defaultValue={params?.endDate || ""} />
        </FieldWrapper>
        <Button type="submit">Filter</Button>
        {hasActiveFilters && (
          <Link href="/employees/salaries">
            <Button type="button" variant="ghost">
              Reset filters
            </Button>
          </Link>
        )}
      </form>

      <Table>
        <TableHead columns={columns} />
        <TableBody>
          {entries.length === 0 ? (
            <TableEmptyState colSpan={columns.length} message="No salary payments match these filters." />
          ) : (
            entries.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>{formatDateTimeInBusinessZone(payment.paidAt, "PP")}</TableCell>
                <TableCell>
                  <Link href={`/employees/${payment.employeeId}`} className="hover:text-accent-text">
                    {payment.employeeName}
                  </Link>
                </TableCell>
                <TableCell>{formatMinor(payment.amountMinor, payment.currencyCode)}</TableCell>
                <TableCell>{payment.recordedByName}</TableCell>
                <TableCell>{payment.note ?? "—"}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination
        basePath="/employees/salaries"
        currentParams={params}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
      />
    </div>
  );
}
