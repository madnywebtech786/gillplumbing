import Link from "next/link";
import { requireAdmin } from "@/lib/auth/dal";
import { getEmployeesList } from "@/server/queries/employees";
import { Table, TableHead, TableBody, TableCell, TableEmptyState } from "@/components/ui/Table";
import { ClickableRow } from "@/components/ui/ClickableRow";
import { Badge } from "@/components/ui/Badge";
import { EmployeeStatusToggle } from "@/components/forms/EmployeeStatusToggle";
import { NewEmployeeDialog } from "@/components/forms/NewEmployeeDialog";
import { formatDateTimeInBusinessZone, BUSINESS_CURRENCY_CODE } from "@/lib/dates/business-time";
import { formatMinor } from "@/lib/money";

export default async function EmployeesPage() {
  await requireAdmin();
  const employees = await getEmployeesList();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Employees</h1>
          <p className="text-sm text-ink-muted mt-1">
            Manage staff accounts and review their work.
          </p>
        </div>
        <NewEmployeeDialog />
      </div>

      <div className="inline-flex rounded-lg border border-border overflow-hidden text-sm w-fit">
        <span className="px-3 py-1.5 font-medium bg-accent-button text-white shadow-sm">Employees</span>
        <Link
          href="/employees/salaries"
          className="px-3 py-1.5 font-medium bg-paper-raised text-ink-muted hover:text-ink"
        >
          Salaries
        </Link>
      </div>

      <Table>
        <TableHead columns={["Name", "Email", "Phone", "Salary", "Status", "Created", "Actions"]} />
        <TableBody>
          {employees.length === 0 ? (
            <TableEmptyState colSpan={7} message="No employees yet. Create the first one above." />
          ) : (
            employees.map((employee) => (
              <ClickableRow key={employee.id} href={`/employees/${employee.id}`}>
                <TableCell>
                  <Link href={`/employees/${employee.id}`} className="font-medium hover:text-accent-text">
                    {employee.name}
                  </Link>
                </TableCell>
                <TableCell>{employee.email}</TableCell>
                <TableCell>{employee.phone ?? "-"}</TableCell>
                <TableCell>
                  {employee.salaryType === "FIXED"
                    ? formatMinor(employee.fixedSalaryAmountMinor, BUSINESS_CURRENCY_CODE)
                    : "-"}
                </TableCell>
                <TableCell>
                  <Badge tone={employee.isActive ? "success" : "danger"}>
                    {employee.isActive ? "Active" : "Deactivated"}
                  </Badge>
                </TableCell>
                <TableCell>{formatDateTimeInBusinessZone(employee.createdAt, "PP")}</TableCell>
                <TableCell>
                  <EmployeeStatusToggle employeeId={employee.id} isActive={employee.isActive} />
                </TableCell>
              </ClickableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
