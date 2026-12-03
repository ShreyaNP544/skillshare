import { getSessionUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { buildIcs } from "@/utils/ics";

/** .ics download for a booked session. Participants only. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const me = await getSessionUser();
  if (!me) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;

  const r = await prisma.sessionRequest.findFirst({
    where: {
      id,
      OR: [{ ownerId: me.id }, { requesterId: me.id }],
      status: { in: ["ACCEPTED", "SCHEDULED", "COMPLETED"] },
    },
    include: {
      skill: { select: { name: true } },
      owner: { select: { name: true } },
      requester: { select: { name: true } },
      slot: { select: { location: true } },
    },
  });
  if (!r) return new Response("Not found", { status: 404 });

  const ics = buildIcs({
    uid: r.id,
    title: `${r.skill.name}: ${r.owner.name} & ${r.requester.name}`,
    description: `CampusBridge session. ${r.meetingDetails ?? ""}`.trim(),
    location: r.meetingDetails ?? r.slot.location,
    start: r.startsAt,
    end: r.endsAt,
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="campusbridge-${r.id}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
