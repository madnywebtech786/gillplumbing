"use client";

import { useState, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FieldWrapper, Input, Textarea } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ErrorState } from "@/components/ui/States";
import { addChargeAction } from "@/server/actions/ledger";
import { formatMinor } from "@/lib/money";

export function AddChargeDialog({ jobReportId, customerKey, outstandingBalanceMinor, currencyCode }) {
  const [open, setOpen] = useState(false);
  const boundAction = addChargeAction.bind(null, jobReportId, customerKey);
  const [state, action] = useActionState(boundAction, undefined);

  if (state?.success && open) {
    setOpen(false);
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Add extra work
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add charge for extra work"
        description={`Current outstanding balance: ${formatMinor(outstandingBalanceMinor, currencyCode)}. This adds a new charge on top for additional work the customer agreed to pay for.`}
      >
        <form action={action} className="flex flex-col gap-4">
          {state?.error && <ErrorState message={state.error} />}
          <FieldWrapper label="Amount" htmlFor="chargeAmount">
            <Input
              id="chargeAmount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              defaultValue={state?.fields?.amount ?? ""}
              required
            />
          </FieldWrapper>
          <FieldWrapper label="What extra work was done" htmlFor="chargeDescription">
            <Textarea
              id="chargeDescription"
              name="description"
              rows={3}
              placeholder="e.g. Replaced corroded valve found during the visit"
              defaultValue={state?.fields?.description ?? ""}
              required
            />
          </FieldWrapper>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving...">Add charge</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
