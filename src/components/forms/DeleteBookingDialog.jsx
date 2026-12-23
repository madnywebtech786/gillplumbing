"use client";

import { useState, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ErrorState } from "@/components/ui/States";
import { deleteBookingAction } from "@/server/actions/bookings";

export function DeleteBookingDialog({ bookingId }) {
  const [open, setOpen] = useState(false);
  const boundAction = deleteBookingAction.bind(null, bookingId);
  const [state, action] = useActionState(boundAction, undefined);

  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete booking
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete this booking?"
        description="This permanently removes the booking. This can't be undone - if any work may have started, use Cancel booking instead."
      >
        <form action={action} className="flex flex-col gap-4">
          {state?.error && <ErrorState message={state.error} />}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Back
            </Button>
            <SubmitButton variant="danger" pendingLabel="Deleting...">
              Delete booking
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
