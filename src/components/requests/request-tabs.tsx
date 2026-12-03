"use client";

import { Tab, TabList, Tabs } from "@/components/application/tabs/tabs";
import { useQueryParams } from "@/hooks/use-query-params";

export function RequestTabs({
  counts,
}: {
  counts: { incoming: number; outgoing: number; upcoming: number };
}) {
  const q = useQueryParams();
  const items = [
    { id: "incoming", label: "Incoming", badge: counts.incoming || undefined },
    { id: "outgoing", label: "Sent", badge: counts.outgoing || undefined },
    { id: "upcoming", label: "Upcoming", badge: counts.upcoming || undefined },
    { id: "history", label: "History" },
  ];
  return (
    <Tabs
      selectedKey={q.get("box") || "incoming"}
      onSelectionChange={(k) =>
        q.set({ box: k === "incoming" ? null : String(k) })
      }
    >
      <TabList type="underline" size="sm" items={items}>
        {(item) => <Tab id={item.id} label={item.label} badge={item.badge} />}
      </TabList>
    </Tabs>
  );
}
