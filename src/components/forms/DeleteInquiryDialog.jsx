"use client";

import { useState, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ErrorState } from "@/components/ui/States";
import { deleteInquiryAction } from "@/server/actions/inquiries";

export function DeleteInquiryDialog({ inquiryId }) {
  const [open, setOpen] = useState(false);
  const boundAction = deleteInquiryAction.bind(null, inquiryId);
  const [state, action] = useActionState(boundAction, undefined);

  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete inquiry
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete this inquiry?"
        description="This permanently removes the inquiry. This can't be undone - if you just want to mark it as not going anywhere, use Close inquiry instead."
      >
        <form action={action} className="flex flex-col gap-4">
          {state?.error && <ErrorState message={state.error} />}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Back
            </Button>
            <SubmitButton variant="danger" pendingLabel="Deleting...">
              Delete inquiry
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
