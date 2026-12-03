"use client";

import { type ReactNode, useState } from "react";
import {
  Dialog,
  Modal,
  ModalOverlay,
} from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";

/**
 * A modal that asks for a (required or optional) reason, then calls `onConfirm`.
 * Used for decline, cancel, no-show, suspend.
 */
export function ReasonDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  required,
  isPending,
  placeholder = "Add a short note…",
  onConfirm,
  children,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  required?: boolean;
  isPending?: boolean;
  placeholder?: string;
  onConfirm: (reason: string) => void | Promise<unknown>;
  children?: ReactNode;
}) {
  const [reason, setReason] = useState("");
  const invalid = required && reason.trim().length < 3;
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable>
      <Modal className="max-w-md">
        <Dialog aria-label={title}>
          <div className="flex w-full flex-col gap-5 p-6">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold text-primary">{title}</h2>
              {description && (
                <p className="text-sm text-tertiary">{description}</p>
              )}
            </div>
            {children}
            <TextArea
              label={required ? "Reason" : "Reason (optional)"}
              placeholder={placeholder}
              rows={3}
              value={reason}
              onChange={setReason}
              isRequired={required}
            />
            <div className="flex justify-end gap-3">
              <Button
                color="secondary"
                onClick={() => onOpenChange(false)}
                isDisabled={isPending}
              >
                Back
              </Button>
              <Button
                color={destructive ? "primary-destructive" : "primary"}
                isLoading={isPending}
                isDisabled={invalid}
                onClick={async () => {
                  await onConfirm(reason.trim());
                  setReason("");
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
