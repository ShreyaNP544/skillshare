"use client";

import { Check, Edit01, Trash01, X } from "@untitledui/icons";
import { useState } from "react";
import {
  cancelCollaboration,
  decideCollaboration,
  deleteProject,
  requestCollaboration,
} from "@/actions/projects";
import type { SkillOption } from "@/components/app/skill-select";
import {
  Dialog,
  Modal,
  ModalOverlay,
} from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useServerAction } from "@/hooks/use-server-action";
import { ProjectForm } from "./project-form";

export function JoinProject({
  projectId,
  myRequest,
  full,
}: {
  projectId: string;
  myRequest: { id: string; status: string } | null;
  full: boolean;
}) {
  const dialog = useDisclosure();
  const [pitch, setPitch] = useState("");
  const join = useServerAction(requestCollaboration, {
    onSuccess: () => (dialog.close(), setPitch("")),
  });
  const leave = useServerAction(cancelCollaboration);

  if (myRequest?.status === "ACCEPTED")
    return (
      <Button
        color="secondary"
        isLoading={leave.isPending}
        onClick={() => leave.run(myRequest.id)}
      >
        Leave team
      </Button>
    );
  if (myRequest?.status === "REQUESTED")
    return (
      <Button
        color="secondary"
        isLoading={leave.isPending}
        onClick={() => leave.run(myRequest.id)}
      >
        Withdraw request
      </Button>
    );
  return (
    <>
      <Button onClick={dialog.open} isDisabled={full}>
        {full ? "Team is full" : "Ask to join"}
      </Button>
      <ModalOverlay
        isOpen={dialog.isOpen}
        onOpenChange={dialog.onOpenChange}
        isDismissable
      >
        <Modal className="max-w-md">
          <Dialog aria-label="Ask to join">
            <div className="flex w-full flex-col gap-5 p-6">
              <h2 className="text-lg font-semibold text-primary">
                Ask to join
              </h2>
              <TextArea
                label="Your pitch"
                rows={4}
                value={pitch}
                onChange={setPitch}
                placeholder="What would you bring to the team?"
              />
              <div className="flex justify-end gap-3">
                <Button color="secondary" onClick={dialog.close}>
                  Cancel
                </Button>
                <Button
                  isLoading={join.isPending}
                  isDisabled={pitch.trim().length < 10}
                  onClick={() => join.run({ projectId, pitch })}
                >
                  Send
                </Button>
              </div>
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

export function DecideCollab({ requestId }: { requestId: string }) {
  const accept = useServerAction((id: string) =>
    decideCollaboration(id, "ACCEPTED"),
  );
  const decline = useServerAction((id: string) =>
    decideCollaboration(id, "DECLINED"),
  );
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        iconLeading={Check}
        isLoading={accept.isPending}
        onClick={() => accept.run(requestId)}
      >
        Accept
      </Button>
      <Button
        size="sm"
        color="secondary"
        iconLeading={X}
        isLoading={decline.isPending}
        onClick={() => decline.run(requestId)}
      >
        Decline
      </Button>
    </div>
  );
}

export function OwnerProjectActions({
  project,
  options,
}: {
  project: React.ComponentProps<typeof ProjectForm>["initial"] & { id: string };
  options: SkillOption[];
}) {
  const edit = useDisclosure();
  const remove = useServerAction(deleteProject);
  return (
    <div className="flex gap-2">
      <Button color="secondary" iconLeading={Edit01} onClick={edit.open}>
        Edit
      </Button>
      <Button
        color="secondary-destructive"
        iconLeading={Trash01}
        isLoading={remove.isPending}
        onClick={() =>
          confirm("Delete this project?") && remove.run(project.id)
        }
      >
        Delete
      </Button>
      <ModalOverlay
        isOpen={edit.isOpen}
        onOpenChange={edit.onOpenChange}
        isDismissable
      >
        <Modal className="max-w-2xl">
          <Dialog aria-label="Edit project">
            <div className="flex w-full flex-col gap-5 p-6">
              <h2 className="text-lg font-semibold text-primary">
                Edit project
              </h2>
              <ProjectForm
                options={options}
                initial={project}
                onDone={edit.close}
              />
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}
