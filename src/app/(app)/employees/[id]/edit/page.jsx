import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { getEmployeeById } from "@/server/services/employeeService";
import { Card, CardHeader } from "@/components/ui/Card";
import { EditEmployeeForm } from "@/components/forms/EditEmployeeForm";

export default async function EditEmployeePage({ params }) {
  await requireAdmin();
  const { id } = await params;

  const employee = await getEmployeeById(id);
  if (!employee) {
    notFound();
  }

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-4">
      <Link href={`/employees/${id}`} className="text-sm text-ink-muted hover:text-ink">
        ← Back to employee
      </Link>
      <Card>
        <CardHeader title="Edit employee" description={employee.name} />
        <EditEmployeeForm
          employee={{
            id: employee._id.toString(),
            name: employee.name,
            phone: employee.phone ?? null,
            salaryType: employee.salaryType ?? "VARIABLE",
            fixedSalaryAmountMinor: employee.fixedSalaryAmountMinor ?? null,
          }}
        />
      </Card>
    </div>
  );
}
