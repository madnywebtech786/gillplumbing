"use client";

import { useState, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ErrorState } from "@/components/ui/States";
import { deleteJobReportAction } from "@/server/actions/jobReports";

export function DeleteJobReportDialog({ jobReportId }) {
  const [open, setOpen] = useState(false);
  const boundAction = deleteJobReportAction.bind(null, jobReportId);
  const [state, action] = useActionState(boundAction, undefined);

  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete report
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete this job report?"
        description="This permanently removes the report and every charge, payment, refund, adjustment or reversal it caused - the customer's balance is corrected as if none of it ever happened. If this report's submission completed the booking, the booking reverts too. This can't be undone. If you only need to correct the amounts while keeping a record it happened, use Void report instead."
      >
        <form action={action} className="flex flex-col gap-4">
          {state?.error && <ErrorState message={state.error} />}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Back
            </Button>
            <SubmitButton variant="danger" pendingLabel="Deleting...">
              Delete report
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
