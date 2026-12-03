import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, EmptyNote, PageHeader, PageSkeleton } from "@/components/app/ui";
import { Button } from "@/components/base/buttons/button";
import { SlotForm } from "@/components/slots/slot-form";
import { SlotList } from "@/components/slots/slot-list";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { getOwnSkills } from "@/lib/data/profile";
import { getOwnSlots } from "@/lib/data/slots";

export const metadata: Metadata = { title: "Availability" };

async function Content() {
  const me = await requireUser();
  const [slots, { offers }] = await Promise.all([
    getOwnSlots(me.id),
    getOwnSkills(me.id),
  ]);
  return (
    <>
      <Card
        title="Publish a slot"
        description="Times are in your local time zone. Booked slots can't be edited; cancel the session instead."
      >
        {offers.length ? (
          <SlotForm
            offers={offers.map((o) => ({ id: o.id, name: o.skill.name }))}
          />
        ) : (
          <EmptyNote
            title="Add a skill you can teach first"
            action={<Button href={ROUTES.skills}>Add skills</Button>}
          />
        )}
      </Card>
      <Card
        title="Your schedule"
        description="Open, requested and booked slots from the past week onward."
      >
        <SlotList slots={slots} />
      </Card>
    </>
  );
}

export default function AvailabilityPage() {
  return (
    <>
      <PageHeader
        title="Availability"
        description="When people can book you. A slot can only be booked once."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
