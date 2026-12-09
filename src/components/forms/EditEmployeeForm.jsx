"use client";

import { useState, useActionState } from "react";
import { updateEmployeeAction } from "@/server/actions/employees";
import { FieldWrapper, Input } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ErrorState } from "@/components/ui/States";

function minorToDecimalString(amountMinor) {
  if (!amountMinor) return "";
  return (amountMinor / 100).toFixed(2);
}

export function EditEmployeeForm({ employee }) {
  const boundAction = updateEmployeeAction.bind(null, employee.id);
  const [state, action] = useActionState(boundAction, undefined);
  const fields = state?.fields;
  const [salaryType, setSalaryType] = useState(fields?.salaryType ?? employee.salaryType ?? "VARIABLE");

  return (
    <form action={action} className="flex flex-col gap-4">
      {state?.error && <ErrorState message={state.error} />}

      <FieldWrapper label="Full name" htmlFor="name">
        <Input id="name" name="name" defaultValue={fields?.name ?? employee.name} required />
      </FieldWrapper>

      <FieldWrapper label="Phone (optional)" htmlFor="phone">
        <Input id="phone" name="phone" type="tel" defaultValue={fields?.phone ?? employee.phone ?? ""} />
      </FieldWrapper>

      <FieldWrapper label="Salary type">
        <div className="inline-flex rounded-lg border border-border overflow-hidden text-sm w-fit">
          {[
            { value: "FIXED", label: "Fixed rate" },
            { value: "VARIABLE", label: "Variable" },
          ].map((option) => (
            <label
              key={option.value}
              className={`cursor-pointer px-3 py-1.5 font-medium transition-colors ${
                salaryType === option.value
                  ? "bg-accent-button text-white shadow-sm"
                  : "bg-paper-raised text-ink-muted hover:text-ink"
              }`}
            >
              <input
                type="radio"
                name="salaryType"
                value={option.value}
                checked={salaryType === option.value}
                onChange={() => setSalaryType(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </FieldWrapper>

      {salaryType === "FIXED" && (
        <FieldWrapper label="Fixed salary amount" htmlFor="fixedSalaryAmount">
          <Input
            id="fixedSalaryAmount"
            name="fixedSalaryAmount"
            placeholder="0.00"
            defaultValue={fields?.fixedSalaryAmount ?? minorToDecimalString(employee.fixedSalaryAmountMinor)}
          />
        </FieldWrapper>
      )}

      <SubmitButton pendingLabel="Saving..." className="mt-2">
        Save changes
      </SubmitButton>
    </form>
  );
}
