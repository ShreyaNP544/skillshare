"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "@/stores/toast-store";
import type { ActionResult, FieldErrors } from "@/types/action";

type Options<T> = {
  /** Toast the server's success message (default true). */
  toastSuccess?: boolean;
  onSuccess?: (data: T) => void;
};

/**
 * One way to call a server action from a client component: pending state, field errors,
 * and toasts. Keeps forms free of try/catch and useState boilerplate.
 */
export function useServerAction<I, T>(
  action: (input: I) => Promise<ActionResult<T>>,
  options: Options<T> = {},
) {
  const [isPending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const { toastSuccess = true, onSuccess } = options;

  const run = useCallback(
    (input: I) =>
      new Promise<ActionResult<T> | undefined>((resolve) => {
        startTransition(async () => {
          // Redirects thrown by the action navigate away; the promise then never resolves, which is fine.
          const result = await action(input);
          if (result?.ok) {
            setFieldErrors({});
            setError(null);
            if (toastSuccess && result.message) toast.success(result.message);
            onSuccess?.(result.data);
          } else if (result) {
            setFieldErrors(result.fieldErrors ?? {});
            setError(result.error);
            toast.error(result.error);
          }
          resolve(result);
        });
      }),
    [action, onSuccess, toastSuccess],
  );

  /** First error message for a field, for an input's `hint`. */
  const fieldError = useCallback(
    (name: string) => fieldErrors[name]?.[0],
    [fieldErrors],
  );

  return {
    run,
    isPending,
    error,
    fieldErrors,
    fieldError,
    reset: () => (setFieldErrors({}), setError(null)),
  };
}
