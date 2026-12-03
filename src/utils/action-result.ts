import type { ZodError } from "zod";
import type { ActionResult, FieldErrors } from "@/types/action";

export const ok = <T>(data: T, message?: string): ActionResult<T> => ({
  ok: true,
  data,
  message,
});

export const fail = (
  error: string,
  fieldErrors?: FieldErrors,
): ActionResult<never> => ({ ok: false, error, fieldErrors });

export const fromZod = (error: ZodError): ActionResult<never> => {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return fail(
    error.issues[0]?.message ?? "Please check the form.",
    fieldErrors,
  );
};
