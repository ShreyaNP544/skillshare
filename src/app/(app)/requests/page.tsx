import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Card,
  EmptyNote,
  PageHeader,
  PageSkeleton,
  Skeleton,
} from "@/components/app/ui";
import { RequestList } from "@/components/requests/request-row";
import { RequestTabs } from "@/components/requests/request-tabs";
import { requireUser } from "@/lib/auth/dal";
import {
  getRequestCounts,
  listRequests,
  type RequestBox,
} from "@/lib/data/requests";

export const metadata: Metadata = { title: "Requests" };

type Search = Promise<{ box?: string }>;

const EMPTY: Record<RequestBox, { title: string; description: string }> = {
  incoming: {
    title: "No requests waiting for you",
    description:
      "When someone requests one of your slots, you'll accept or decline it here.",
  },
  outgoing: {
    title: "No pending requests",
    description: "Requests you send stay here until the other person answers.",
  },
  upcoming: {
    title: "No upcoming sessions",
    description: "Accepted and scheduled sessions show up here.",
  },
  history: {
    title: "No history yet",
    description:
      "Completed, declined, cancelled and expired requests show up here.",
  },
};

const asBox = (v?: string): RequestBox =>
  v === "outgoing" || v === "upcoming" || v === "history" ? v : "incoming";

async function Tabs() {
  const me = await requireUser();
  return <RequestTabs counts={await getRequestCounts(me.id)} />;
}

async function List({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  const box = asBox((await searchParams).box);
  const rows = await listRequests(me.id, box);
  return (
    <Card>
      <RequestList rows={rows} empty={<EmptyNote {...EMPTY[box]} />} />
    </Card>
  );
}

export default function RequestsPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <>
      <PageHeader
        title="Requests"
        description="Requested → Accepted → Scheduled → Completed. Open a request to act on it."
      />
      <Suspense fallback={<Skeleton className="h-10 w-96" />}>
        <Tabs />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}
