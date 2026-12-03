"use client";

import { AlertCircle, CheckCircle, InfoCircle, X } from "@untitledui/icons";
import { useToastStore } from "@/stores/toast-store";
import { cx } from "@/utils/cx";

const ICONS = { success: CheckCircle, error: AlertCircle, info: InfoCircle };
const TONES = {
  success: "text-fg-success-primary",
  error: "text-fg-error-primary",
  info: "text-fg-brand-primary",
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:w-96"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full items-start gap-3 rounded-xl bg-primary p-4 shadow-lg ring-1 ring-secondary animate-in fade-in slide-in-from-bottom-2"
          >
            <Icon className={cx("mt-0.5 size-5 shrink-0", TONES[t.tone])} />
            <p className="flex-1 text-sm font-medium text-secondary">
              {t.title}
            </p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="text-fg-quaternary hover:text-fg-quaternary_hover"
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
