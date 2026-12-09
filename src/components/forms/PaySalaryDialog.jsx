"use client";

import { useRef, useState, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FieldWrapper, Input, Select } from "@/components/ui/FormField";
import { DatePicker } from "@/components/ui/DatePicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ErrorState } from "@/components/ui/States";
import { recordSalaryPaymentAction } from "@/server/actions/salaryPayments";
import { getTodayDayKey } from "@/lib/dates/business-time";

function minorToDecimalString(amountMinor) {
  if (!amountMinor) return "";
  return (amountMinor / 100).toFixed(2);
}

export function PaySalaryDialog({ employee, employees = [] }) {
  const [open, setOpen] = useState(false);
  const formRef = useRef(null);
  const [state, action] = useActionState(recordSalaryPaymentAction, undefined);
  const [amount, setAmount] = useState(minorToDecimalString(employee?.defaultAmountMinor));

  if (state?.success && open) {
    setOpen(false);
    formRef.current?.reset();
  }

  function handleClose() {
    setOpen(false);
    if (!state?.error) {
      formRef.current?.reset();
      setAmount(minorToDecimalString(employee?.defaultAmountMinor));
    }
  }

  function handleEmployeeChange(event) {
    const picked = employees.find((candidate) => candidate.id === event.target.value);
    setAmount(minorToDecimalString(picked?.fixedSalaryAmountMinor));
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Pay salary
      </Button>
      <Dialog
        open={open}
        onClose={handleClose}
        title="Pay salary"
        description={employee ? `Record a salary payment for ${employee.name}.` : "Record a salary payment."}
      >
        <form ref={formRef} action={action} className="flex flex-col gap-4">
          {state?.error && <ErrorState message={state.error} />}

          {employee ? (
            <input type="hidden" name="employeeId" value={employee.id} />
          ) : (
            <FieldWrapper label="Employee" htmlFor="employeeId">
              <Select
                id="employeeId"
                name="employeeId"
                required
                defaultValue={state?.fields?.employeeId ?? ""}
                onChange={handleEmployeeChange}
              >
                <option value="" disabled>
                  Select an employee
                </option>
                {employees.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </Select>
            </FieldWrapper>
          )}

          <FieldWrapper label="Date" htmlFor="paidAt">
            <DatePicker
              id="paidAt"
              name="paidAt"
              defaultValue={state?.fields?.paidAt ?? getTodayDayKey()}
              required
            />
          </FieldWrapper>

          <FieldWrapper label="Amount" htmlFor="amount">
            <Input
              id="amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </FieldWrapper>

          <FieldWrapper label="Note (optional)" htmlFor="note">
            <Input id="note" name="note" defaultValue={state?.fields?.note ?? ""} />
          </FieldWrapper>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={handleClose}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving...">Pay salary</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
