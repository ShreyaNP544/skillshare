import "server-only";
import { unstable_rethrow } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import type { ActionResult } from "@/types/action";
import { fail } from "@/utils/action-result";

/** An error whose message is safe to show the user. */
export class AppError extends Error {}

export const assert: (
  condition: unknown,
  message: string,
) => asserts condition = (condition, message) => {
  if (!condition) throw new AppError(message);
};

/**
 * Wraps a server action body: lets Next's redirect/notFound through, turns AppError and
 * unique-constraint violations into friendly results, and hides everything else.
 */
export async function safeAction<T>(
  fn: () => Promise<ActionResult<T>>,
  conflictMessage = "That was just changed by someone else. Refresh and try again.",
): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof AppError) return fail(err.message);
    // P2002: unique violation (e.g. the one-booking-per-slot index). P2034: write conflict / deadlock.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      (err.code === "P2002" || err.code === "P2034")
    )
      return fail(conflictMessage);
    console.error("[action]", err);
    return fail("Something went wrong. Please try again.");
  }
}
