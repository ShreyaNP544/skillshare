"use client";

import { AlertTriangle, Check, CheckCircle, Clock, X } from "@untitledui/icons";
import { useState } from "react";
import {
  acceptRequest,
  cancelRequest,
  confirmMeeting,
  declineRequest,
  disputeNoShow,
  markComplete,
  reportNoShow,
} from "@/actions/requests";
import { ReasonDialog } from "@/components/app/reason-dialog";
import {
  Dialog,
  Modal,
  ModalOverlay,
} from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useServerAction } from "@/hooks/use-server-action";
import type { RequestDetail } from "@/lib/data/requests";

type Can = RequestDetail["can"];

function MeetingDialog({
  requestId,
  initial,
  isOpen,
  onOpenChange,
  label,
}: {
  requestId: string;
  initial: string;
  isOpen: boolean;
  onOpenChange: (o: boolean) => void;
  label: string;
}) {
  const [details, setDetails] = useState(initial);
  const { run, isPending } = useServerAction(confirmMeeting, {
    onSuccess: () => onOpenChange(false),
  });
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable>
      <Modal className="max-w-md">
        <Dialog aria-label={label}>
          <div className="flex w-full flex-col gap-5 p-6">
            <div>
              <h2 className="text-lg font-semibold text-primary">{label}</h2>
              <p className="text-sm text-tertiary">
                Add a meeting link (Meet, Zoom) or a place on campus. Confirming
                moves the session to Scheduled.
              </p>
            </div>
            <TextArea
              label="Meeting details"
              rows={3}
              value={details}
              onChange={setDetails}
              placeholder="https://meet.google.com/… or Library, 2nd floor, table 4"
            />
            <div className="flex justify-end gap-3">
              <Button color="secondary" onClick={() => onOpenChange(false)}>
                Back
              </Button>
              <Button
                isLoading={isPending}
                isDisabled={details.trim().length < 3}
                onClick={() => run({ requestId, meetingDetails: details })}
              >
                Confirm
              </Button>
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * Only the buttons the server says this viewer may use are rendered (from `can`).
 * The server re-checks every one of them anyway.
 */
export function RequestActions({
  id,
  status,
  can,
  meetingDetails,
  slotLocation,
  waitingForOther,
}: {
  id: string;
  status: string;
  can: Can;
  meetingDetails: string | null;
  slotLocation: string | null;
  waitingForOther: boolean;
}) {
  const accept = useServerAction(acceptRequest);
  const decline = useServerAction(declineRequest);
  const cancel = useServerAction(cancelRequest);
  const complete = useServerAction(markComplete);
  const noShow = useServerAction(reportNoShow);
  const dispute = useServerAction(disputeNoShow);

  const declineDlg = useDisclosure();
  const cancelDlg = useDisclosure();
  const meetingDlg = useDisclosure();
  const noShowDlg = useDisclosure();
  const disputeDlg = useDisclosure();

  const booked = status !== "REQUESTED";
  const anything = Object.entries(can).some(
    ([k, v]) =>
      v && !["shareContact", "withdrawContact", "chat", "feedback"].includes(k),
  );

  return (
    <div className="flex flex-col gap-3">
      {waitingForOther && (
        <p className="inline-flex items-center gap-2 text-sm text-tertiary">
          <Clock className="size-4" /> You marked this complete. Waiting for the
          other person to confirm (auto-completes after 48h).
        </p>
      )}
      {anything && (
        <div className="flex flex-wrap gap-3">
          {can.accept && (
            <Button
              iconLeading={Check}
              isLoading={accept.isPending}
              onClick={() => accept.run(id)}
            >
              Accept
            </Button>
          )}
          {can.decline && (
            <Button color="secondary" iconLeading={X} onClick={declineDlg.open}>
              Decline
            </Button>
          )}
          {can.schedule && (
            <Button
              color={status === "ACCEPTED" ? "primary" : "secondary"}
              iconLeading={Clock}
              onClick={meetingDlg.open}
            >
              {status === "ACCEPTED"
                ? "Confirm meeting details"
                : "Edit meeting details"}
            </Button>
          )}
          {can.markComplete && (
            <Button
              iconLeading={CheckCircle}
              isLoading={complete.isPending}
              onClick={() => complete.run(id)}
            >
              {waitingForOther ? "Waiting…" : "Mark as completed"}
            </Button>
          )}
          {can.reportNoShow && (
            <Button
              color="secondary-destructive"
              iconLeading={AlertTriangle}
              onClick={noShowDlg.open}
            >
              Report no-show
            </Button>
          )}
          {can.disputeNoShow && (
            <Button color="secondary" onClick={disputeDlg.open}>
              Dispute no-show
            </Button>
          )}
          {can.cancel && (
            <Button color="tertiary-destructive" onClick={cancelDlg.open}>
              {booked ? "Cancel session" : "Withdraw request"}
            </Button>
          )}
        </div>
      )}

      <ReasonDialog
        isOpen={declineDlg.isOpen}
        onOpenChange={declineDlg.onOpenChange}
        title="Decline this request?"
        description="The learner is told, with your reason if you add one."
        confirmLabel="Decline"
        destructive
        isPending={decline.isPending}
        onConfirm={(reason) =>
          decline.run({ requestId: id, reason }).then(declineDlg.close)
        }
      />
      <ReasonDialog
        isOpen={cancelDlg.isOpen}
        onOpenChange={cancelDlg.onOpenChange}
        title={booked ? "Cancel this session?" : "Withdraw this request?"}
        description={
          booked
            ? "The slot opens up again. Cancelling less than 2 hours before the start counts against your reliability."
            : undefined
        }
        confirmLabel={booked ? "Cancel session" : "Withdraw"}
        destructive
        required={booked}
        isPending={cancel.isPending}
        onConfirm={(reason) =>
          cancel.run({ requestId: id, reason }).then(cancelDlg.close)
        }
      />
      <ReasonDialog
        isOpen={noShowDlg.isOpen}
        onOpenChange={noShowDlg.onOpenChange}
        title="Report a no-show"
        description="Only report this if the other person didn't turn up. They can dispute it, and an admin will review."
        confirmLabel="Report"
        destructive
        required
        isPending={noShow.isPending}
        onConfirm={(reason) =>
          noShow.run({ requestId: id, reason }).then(noShowDlg.close)
        }
      />
      <ReasonDialog
        isOpen={disputeDlg.isOpen}
        onOpenChange={disputeDlg.onOpenChange}
        title="Dispute this no-show"
        description="Tell the admins what happened. They'll review it."
        confirmLabel="Send to admins"
        required
        isPending={dispute.isPending}
        onConfirm={(reason) =>
          dispute.run({ requestId: id, reason }).then(disputeDlg.close)
        }
      />
      <MeetingDialog
        requestId={id}
        initial={meetingDetails ?? slotLocation ?? ""}
        isOpen={meetingDlg.isOpen}
        onOpenChange={meetingDlg.onOpenChange}
        label={
          status === "ACCEPTED"
            ? "Confirm meeting details"
            : "Edit meeting details"
        }
      />
    </div>
  );
}
