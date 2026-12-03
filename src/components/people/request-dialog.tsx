"use client";

import { useState } from "react";
import { createRequest } from "@/actions/requests";
import {
  Dialog,
  Modal,
  ModalOverlay,
} from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { TextArea } from "@/components/base/textarea/textarea";
import { LEVEL_LABEL } from "@/constants/skills";
import type { SkillLevel } from "@/generated/prisma/enums";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useServerAction } from "@/hooks/use-server-action";
import { formatSlotRange } from "@/utils/date";

export type BookableSlot = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  offerSkillId: string | null;
};
type Offer = { skillId: string; name: string; level: SkillLevel };

/** Request a session (or a skill swap) on one of someone's open slots. */
export function RequestDialog({
  ownerName,
  slot,
  offers,
  myOffers,
  theyWant,
  triggerLabel,
}: {
  ownerName: string;
  slot: BookableSlot;
  offers: Offer[];
  myOffers: { skillId: string; name: string }[];
  theyWant: string[];
  /** Render the trigger as a time chip (e.g. "6:00 PM") instead of a "Request" button. */
  triggerLabel?: string;
}) {
  const dialog = useDisclosure();
  const choices = slot.offerSkillId
    ? offers.filter((o) => o.skillId === slot.offerSkillId)
    : offers;
  const [skillId, setSkillId] = useState<string | null>(
    choices[0]?.skillId ?? null,
  );
  const [swapSkillId, setSwap] = useState<string>("none");
  const [message, setMessage] = useState("");
  const { run, isPending, fieldError } = useServerAction(createRequest);
  // Skills of mine that they want go first: those make a good swap.
  const swapOptions = [...myOffers].sort(
    (a, b) =>
      Number(theyWant.includes(b.skillId)) -
      Number(theyWant.includes(a.skillId)),
  );

  return (
    <>
      {triggerLabel ? (
        <button
          type="button"
          onClick={dialog.open}
          disabled={choices.length === 0}
          className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-secondary shadow-xs ring-1 ring-primary transition-all ring-inset hover:-translate-y-px hover:text-brand-secondary hover:ring-2 hover:ring-brand disabled:opacity-40"
        >
          {triggerLabel}
        </button>
      ) : (
        <Button size="sm" onClick={dialog.open} isDisabled={choices.length === 0}>
          Request
        </Button>
      )}
      <ModalOverlay
        isOpen={dialog.isOpen}
        onOpenChange={dialog.onOpenChange}
        isDismissable
      >
        <Modal className="max-w-lg">
          <Dialog aria-label="Request a session">
            <div className="flex w-full flex-col gap-5 p-6">
              <div>
                <h2 className="text-lg font-semibold text-primary">
                  Request a session with {ownerName}
                </h2>
                <p className="text-sm text-tertiary">
                  {formatSlotRange(slot.startsAt, slot.endsAt)}
                </p>
              </div>
              <Select
                label="Skill"
                selectedKey={skillId}
                onSelectionChange={(k) => setSkillId(k ? String(k) : null)}
                items={choices.map((o) => ({
                  id: o.skillId,
                  label: o.name,
                  supportingText: LEVEL_LABEL[o.level],
                }))}
              >
                {(item) => (
                  <Select.Item
                    id={item.id}
                    label={item.label}
                    supportingText={item.supportingText}
                  />
                )}
              </Select>
              {myOffers.length > 0 && (
                <Select
                  label="Offer a skill swap? (optional)"
                  hint="Teach them something back in return."
                  selectedKey={swapSkillId}
                  onSelectionChange={(k) => setSwap(String(k))}
                  items={[
                    { id: "none", label: "No, just a session" },
                    ...swapOptions.map((o) => ({
                      id: o.skillId,
                      label: o.name,
                      supportingText: theyWant.includes(o.skillId)
                        ? "they want this"
                        : undefined,
                    })),
                  ]}
                >
                  {(item) => (
                    <Select.Item
                      id={item.id}
                      label={item.label}
                      supportingText={item.supportingText}
                    />
                  )}
                </Select>
              )}
              <TextArea
                label="Message"
                isRequired
                rows={4}
                value={message}
                onChange={setMessage}
                placeholder="What do you want to learn? What's your current level? Any goal or deadline?"
                hint={fieldError("message")}
                isInvalid={Boolean(fieldError("message"))}
              />
              <div className="flex justify-end gap-3">
                <Button color="secondary" onClick={dialog.close}>
                  Cancel
                </Button>
                <Button
                  isLoading={isPending}
                  isDisabled={!skillId || message.trim().length < 10}
                  onClick={() =>
                    skillId &&
                    run({
                      slotId: slot.id,
                      skillId,
                      swapSkillId: swapSkillId === "none" ? null : swapSkillId,
                      message,
                    })
                  }
                >
                  Send request
                </Button>
              </div>
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}
