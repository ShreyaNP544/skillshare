"use client";

import { BellOff01, CheckDone01 } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { markAllNotificationsRead, markNotificationRead } from "@/actions/notifications";
import { NotificationRow } from "@/components/app/notification-menu";
import { Tab, TabList, Tabs } from "@/components/application/tabs/tabs";
import { Button } from "@/components/base/buttons/button";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { Reveal } from "@/components/motion/reveal";
import { type NotificationPreview, useSessionStore } from "@/stores/session-store";

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.getTime() > Date.now() - 7 * 86_400_000 ? "This week" : "Earlier";
};

export function NotificationList({ items: initial }: { items: NotificationPreview[] }) {
  const router = useRouter();
  const markReadStore = useSessionStore((s) => s.markRead);
  const [items, setItems] = useState(initial);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [, startTransition] = useTransition();
  const unread = items.filter((n) => !n.readAt).length;

  const groups = useMemo(() => {
    const list = tab === "unread" ? items.filter((n) => !n.readAt) : items;
    const map = new Map<string, NotificationPreview[]>();
    for (const n of list) map.set(dayLabel(n.createdAt), [...(map.get(dayLabel(n.createdAt)) ?? []), n]);
    return [...map.entries()];
  }, [items, tab]);

  const now = () => new Date().toISOString();
  const open = (n: NotificationPreview) => {
    if (!n.readAt) {
      setItems((cur) => cur.map((x) => (x.id === n.id ? { ...x, readAt: now() } : x)));
      markReadStore(n.id);
      startTransition(() => markNotificationRead(n.id));
    }
    if (n.link) router.push(n.link);
  };
  const markAll = () => {
    setItems((cur) => cur.map((x) => ({ ...x, readAt: x.readAt ?? now() })));
    markReadStore();
    startTransition(() => markAllNotificationsRead());
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b border-secondary pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-display-xs font-semibold tracking-tight text-primary">Notifications</h1>
          <p className="text-md text-tertiary">{unread ? `You have ${unread} unread ${unread === 1 ? "notification" : "notifications"}.` : "You're all caught up."}</p>
        </div>
        <Button color="secondary" iconLeading={CheckDone01} isDisabled={!unread} onClick={markAll}>
          Mark all as read
        </Button>
      </div>

      <Tabs selectedKey={tab} onSelectionChange={(k) => setTab(k as "all" | "unread")}>
        <TabList type="button-minimal" size="sm" className="w-fit">
          <Tab id="all" label="All" />
          <Tab id="unread" label="Unread" badge={unread || undefined} />
        </TabList>
      </Tabs>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-primary px-6 py-16 text-center ring-1 ring-secondary">
          <FeaturedIcon icon={BellOff01} color="gray" theme="modern" size="lg" />
          <div>
            <p className="text-md font-semibold text-primary">{tab === "unread" ? "No unread notifications" : "Nothing here yet"}</p>
            <p className="text-sm text-tertiary">Requests, replies and reminders will appear here.</p>
          </div>
        </div>
      ) : (
        <Reveal stagger className="flex flex-col gap-6">
          {groups.map(([label, list]) => (
            <section key={label} className="flex flex-col gap-2">
              <h2 className="px-1 text-xs font-semibold tracking-wide text-quaternary uppercase">{label}</h2>
              <div className="divide-y divide-secondary overflow-hidden rounded-2xl bg-primary shadow-xs ring-1 ring-secondary">
                {list.map((n) => (
                  <NotificationRow key={n.id} n={n} onOpen={open} />
                ))}
              </div>
            </section>
          ))}
        </Reveal>
      )}
    </div>
  );
}
