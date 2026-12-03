"use client";

import { Bell01, CheckDone01 } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button as AriaButton, Dialog as AriaDialog, DialogTrigger as AriaDialogTrigger, Popover as AriaPopover } from "react-aria-components";
import { markAllNotificationsRead, markNotificationRead } from "@/actions/notifications";
import { notificationStyle, TONE_CLASS } from "@/constants/notifications";
import { ROUTES } from "@/constants/routes";
import { type NotificationPreview, useSessionStore } from "@/stores/session-store";
import { cx } from "@/utils/cx";
import { timeAgo } from "@/utils/date";

export function NotificationRow({ n, onOpen, compact }: { n: NotificationPreview; onOpen: (n: NotificationPreview) => void; compact?: boolean }) {
  const { icon: Icon, tone } = notificationStyle(n.type);
  return (
    <button type="button" onClick={() => onOpen(n)} className={cx("group flex w-full items-start gap-3 rounded-lg text-left transition-colors hover:bg-primary_hover", compact ? "p-2.5" : "p-4")}>
      <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-full", TONE_CLASS[tone])}>
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cx("text-sm text-primary", n.readAt ? "font-medium" : "font-semibold")}>{n.title}</span>
        {n.body && <span className="line-clamp-2 text-sm text-tertiary">{n.body}</span>}
        <span className="text-xs text-quaternary">{timeAgo(n.createdAt)}</span>
      </span>
      {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-solid" aria-label="Unread" />}
    </button>
  );
}

/** Bell in the top bar: a header, the latest notifications, and a link to the full page. */
export function NotificationMenu() {
  const router = useRouter();
  const { unread, preview, markRead } = useSessionStore();
  const [, startTransition] = useTransition();

  const open = (n: NotificationPreview, close: () => void) => {
    if (!n.readAt) {
      markRead(n.id);
      startTransition(() => markNotificationRead(n.id));
    }
    close();
    if (n.link) router.push(n.link);
  };

  return (
    <AriaDialogTrigger>
      <AriaButton
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative flex size-10 items-center justify-center rounded-lg text-fg-quaternary outline-focus-ring transition-colors hover:bg-primary_hover hover:text-fg-quaternary_hover focus-visible:outline-2 pressed:bg-primary_hover"
      >
        <Bell01 className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-brand-solid px-1 text-[10px] leading-4 font-semibold text-white tabular-nums ring-2 ring-[var(--color-bg-primary)]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </AriaButton>
      <AriaPopover placement="bottom end" offset={8} className="w-[min(380px,calc(100vw-2rem))] origin-top-right rounded-xl bg-primary shadow-xl ring-1 ring-secondary outline-hidden entering:animate-in entering:fade-in entering:zoom-in-95 exiting:animate-out exiting:fade-out">
        <AriaDialog aria-label="Notifications" className="outline-hidden">
          {({ close }) => (
            <>
              <div className="flex items-center justify-between border-b border-secondary px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-md font-semibold text-primary">Notifications</h2>
                  {unread > 0 && <span className="rounded-full bg-brand-secondary px-2 py-0.5 text-xs font-medium text-brand-secondary">{unread} new</span>}
                </div>
                {unread > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      markRead();
                      startTransition(() => markAllNotificationsRead());
                    }}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-brand-secondary hover:text-brand-secondary_hover"
                  >
                    <CheckDone01 className="size-4" /> Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-[420px] overflow-y-auto p-1.5" data-lenis-prevent>
                {preview.length === 0 ? (
                  <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
                    <p className="text-sm font-semibold text-primary">You're all caught up</p>
                    <p className="text-sm text-tertiary">Requests, replies and reminders will appear here.</p>
                  </div>
                ) : (
                  preview.map((n) => <NotificationRow key={n.id} n={n} compact onOpen={(x) => open(x, close)} />)
                )}
              </div>
              <div className="border-t border-secondary p-2">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    router.push(ROUTES.notifications);
                  }}
                  className="w-full rounded-lg py-2 text-sm font-semibold text-secondary transition-colors hover:bg-primary_hover"
                >
                  View all notifications
                </button>
              </div>
            </>
          )}
        </AriaDialog>
      </AriaPopover>
    </AriaDialogTrigger>
  );
}
