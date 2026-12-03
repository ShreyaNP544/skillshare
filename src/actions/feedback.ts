"use server";

import { refresh } from "next/cache";
import { FEEDBACK_WINDOW_DAYS } from "@/constants/requests";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { assert, safeAction } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { participantRole } from "@/lib/requests";
import { type FeedbackInput, feedbackSchema } from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";
import { addDays } from "@/utils/date";

/** Once per participant per completed session, within 7 days. Blind until both submit (see data layer). */
export async function submitFeedback(
  input: FeedbackInput,
): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = feedbackSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { requestId, rating, comment, tags } = parsed.data;

    await prisma.$transaction(async (tx) => {
      const req = await tx.sessionRequest.findUnique({
        where: { id: requestId },
        include: { skill: { select: { name: true } } },
      });
      const role = req ? participantRole(req, me.id) : null;
      assert(req && role, "Request not found.");
      assert(
        req.status === "COMPLETED" && req.completedAt,
        "You can leave feedback after the session is completed.",
      );
      assert(
        req.completedAt > addDays(new Date(), -FEEDBACK_WINDOW_DAYS),
        `Feedback closes ${FEEDBACK_WINDOW_DAYS} days after the session.`,
      );

      const subjectId = role === "owner" ? req.requesterId : req.ownerId;
      await tx.feedback.create({
        data: { requestId, authorId: me.id, subjectId, rating, comment, tags },
      });
      await notify(tx, [
        {
          userId: subjectId,
          type: "feedback.new",
          title: `${me.name} left feedback for ${req.skill.name}`,
          link: ROUTES.request(req.id),
        },
      ]);
    });
    refresh();
    return ok(undefined, "Thanks! Your feedback is saved.");
  }, "You've already left feedback for this session.");
}
