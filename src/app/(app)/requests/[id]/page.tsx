import {
  ArrowLeft,
  Download01,
  MarkerPin01,
  Monitor01,
} from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Card,
  PageSkeleton,
  Stars,
  StatusBadge,
  UserAvatar,
} from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { RequestActions } from "@/components/requests/request-actions";
import {
  ChatPanel,
  ContactPanel,
  FeedbackForm,
  FeedbackView,
} from "@/components/requests/request-panels";
import { STATUS_LABEL } from "@/constants/requests";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { getRequestDetail } from "@/lib/data/requests";
import { formatFullDate, formatSlotRange, timeAgo } from "@/utils/date";

export const metadata: Metadata = { title: "Request" };

type Params = Promise<{ id: string }>;

async function Content({ params }: { params: Params }) {
  const me = await requireUser();
  const { id } = await params;
  const r = await getRequestDetail(id, me.id);
  const teaching = r.role === "owner";
  const isBooked = ["ACCEPTED", "SCHEDULED", "COMPLETED"].includes(r.status);

  return (
    <>
      <div className="flex flex-col gap-4">
        <Button
          color="link-gray"
          size="sm"
          href={ROUTES.requests}
          iconLeading={<ArrowLeft data-icon className="size-4" />}
          className="self-start"
        >
          All requests
        </Button>
        <div className="flex flex-col gap-4 border-b border-secondary pb-5 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-display-xs font-semibold text-primary">
                {r.skill.name}
                {r.swapSkill && (
                  <span className="text-tertiary"> ⇄ {r.swapSkill.name}</span>
                )}
              </h1>
              <StatusBadge status={r.status} />
              {r.type === "SWAP" && (
                <Badge type="pill-color" color="success" size="sm">
                  Skill swap
                </Badge>
              )}
            </div>
            <p className="text-md text-tertiary">
              {teaching ? "You're teaching" : "You're learning from"}{" "}
              <Link
                href={ROUTES.profile(r.other.username)}
                className="font-medium text-secondary hover:underline"
              >
                {r.other.name}
              </Link>
              {r.type === "SWAP" && r.swapSkill && (
                <>
                  {" "}
                  · in return {teaching ? "they" : "you"} teach{" "}
                  {r.swapSkill.name}
                </>
              )}
            </p>
          </div>
          {isBooked && (
            <Button
              color="secondary"
              size="sm"
              href={`/api/requests/${r.id}/ics`}
              iconLeading={<Download01 data-icon className="size-4" />}
            >
              Add to calendar
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card title="Session">
            <div className="flex flex-col gap-5">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-tertiary">When</dt>
                  <dd className="text-md font-medium text-primary">
                    {formatSlotRange(r.startsAt, r.endsAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-tertiary">Where</dt>
                  <dd className="inline-flex items-center gap-1.5 text-md font-medium text-primary">
                    {r.slot.format === "IN_PERSON" ? (
                      <MarkerPin01 className="size-4" />
                    ) : (
                      <Monitor01 className="size-4" />
                    )}
                    {r.meetingDetails ??
                      r.slot.location ??
                      (r.slot.format === "IN_PERSON"
                        ? "In person (place to be confirmed)"
                        : "Online (link to be confirmed)")}
                  </dd>
                </div>
              </dl>
              <div>
                <p className="text-sm text-tertiary">
                  {teaching ? `${r.other.name}'s message` : "Your message"}
                </p>
                <p className="mt-1 rounded-lg bg-secondary p-3 text-md whitespace-pre-wrap text-secondary">
                  {r.message}
                </p>
              </div>
              {r.declineReason && (
                <p className="text-sm text-tertiary">
                  Decline reason: {r.declineReason}
                </p>
              )}
              {r.cancelReason && (
                <p className="text-sm text-tertiary">
                  Cancel reason: {r.cancelReason}
                </p>
              )}
              <RequestActions
                id={r.id}
                status={r.status}
                can={r.can}
                meetingDetails={r.meetingDetails}
                slotLocation={r.slot.location}
                waitingForOther={
                  r.completionMarkedByMe && r.status === "SCHEDULED"
                }
              />
              {r.completionMarkedByThem && r.status === "SCHEDULED" && (
                <p className="text-sm font-medium text-brand-secondary">
                  {r.other.name} marked this session complete. Confirm it if it
                  happened.
                </p>
              )}
            </div>
          </Card>

          {(r.status === "COMPLETED" || r.myFeedback) && (
            <Card title="Feedback">
              <div className="flex flex-col gap-4">
                {r.can.feedback && (
                  <FeedbackForm requestId={r.id} otherName={r.other.name} />
                )}
                {r.myFeedback && (
                  <FeedbackView title="Your feedback" f={r.myFeedback} />
                )}
                {r.theirFeedback && (
                  <FeedbackView
                    title={`${r.other.name}'s feedback for you`}
                    f={r.theirFeedback}
                  />
                )}
                {r.theirFeedbackPending && (
                  <p className="text-sm text-tertiary">
                    {r.other.name} left feedback. You'll see it once you've left
                    yours.
                  </p>
                )}
                {!r.can.feedback && !r.myFeedback && (
                  <p className="text-sm text-tertiary">
                    The feedback window for this session has closed.
                  </p>
                )}
              </div>
            </Card>
          )}

          <Card title="Messages">
            <ChatPanel
              requestId={r.id}
              messages={r.messages}
              canChat={r.can.chat}
            />
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <Link
              href={ROUTES.profile(r.other.username)}
              className="flex items-center gap-3"
            >
              <UserAvatar
                name={r.other.name}
                src={r.other.avatarUrl}
                size="lg"
              />
              <div>
                <p className="text-md font-semibold text-primary">
                  {r.other.name}
                </p>
                <p className="text-sm text-tertiary">
                  {r.other.department ?? `@${r.other.username}`}
                </p>
              </div>
            </Link>
            <div className="mt-4 flex items-center justify-between text-sm">
              <Stars
                value={r.otherStats?.ratingAvg ?? null}
                count={r.otherStats?.ratingCount}
              />
              <span className="text-tertiary">
                {r.otherStats?.completed ?? 0} sessions
              </span>
            </div>
          </Card>

          <Card title="Contact">
            <ContactPanel
              requestId={r.id}
              otherName={r.other.name.split(" ")[0]}
              contact={r.contact}
              iShared={r.iShared}
              canShare={r.can.shareContact}
              canWithdraw={r.can.withdrawContact}
            />
          </Card>

          <Card title="Timeline">
            <ol className="flex flex-col gap-4">
              {r.events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-solid" />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-primary">
                      {STATUS_LABEL[e.toStatus]}
                      <span className="font-normal text-tertiary">
                        {" "}
                        · {e.actor?.name ?? "System"}
                      </span>
                    </span>
                    {e.note && (
                      <span className="text-sm text-tertiary">{e.note}</span>
                    )}
                    <span
                      className="text-xs text-quaternary"
                      title={formatFullDate(e.createdAt)}
                    >
                      {timeAgo(e.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function RequestPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
