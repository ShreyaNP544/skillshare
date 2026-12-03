"use client";

import {
  ArrowRight,
  BookOpen01,
  Calendar,
  CalendarPlus01,
  Compass03,
  Folder,
  FolderPlus,
  HomeLine,
  MessageSquare02,
  SearchLg,
  Settings01,
  Stars02,
  Bell01,
} from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { type FC, useEffect, useMemo, useState } from "react";
import { Dialog as AriaDialog, Modal as AriaModal, ModalOverlay as AriaModalOverlay } from "react-aria-components";
import { ROUTES } from "@/constants/routes";
import { useUiStore } from "@/stores/ui-store";
import { cx } from "@/utils/cx";

type Command = { id: string; label: string; hint?: string; icon: FC<{ className?: string }>; href: string; group: "Go to" | "Actions" | "Search" };

const COMMANDS: Command[] = [
  { id: "dash", label: "Dashboard", icon: HomeLine, href: ROUTES.dashboard, group: "Go to" },
  { id: "matches", label: "Matches for you", icon: Stars02, href: ROUTES.matches, group: "Go to" },
  { id: "explore", label: "Explore people", icon: Compass03, href: ROUTES.explore, group: "Go to" },
  { id: "requests", label: "Requests", icon: MessageSquare02, href: ROUTES.requests, group: "Go to" },
  { id: "avail", label: "Availability", icon: Calendar, href: ROUTES.availability, group: "Go to" },
  { id: "projects", label: "Projects", icon: Folder, href: ROUTES.projects, group: "Go to" },
  { id: "skills", label: "My skills", icon: BookOpen01, href: ROUTES.skills, group: "Go to" },
  { id: "notif", label: "Notifications", icon: Bell01, href: ROUTES.notifications, group: "Go to" },
  { id: "settings", label: "Settings", icon: Settings01, href: ROUTES.settings, group: "Go to" },
  { id: "slot", label: "Publish a time slot", hint: "Let people book you", icon: CalendarPlus01, href: ROUTES.availability, group: "Actions" },
  { id: "project", label: "Post a project", hint: "Find collaborators", icon: FolderPlus, href: ROUTES.newProject, group: "Actions" },
];

/** ⌘K / Ctrl+K quick navigation. Typing anything also offers a people/skill search. */
export function CommandMenu() {
  const router = useRouter();
  const { commandOpen: isOpen, setCommandOpen } = useUiStore();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!useUiStore.getState().commandOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q ? COMMANDS.filter((c) => c.label.toLowerCase().includes(q)) : COMMANDS;
    const search: Command[] = q
      ? [
          { id: "s-people", label: `Search people and skills for “${query.trim()}”`, icon: SearchLg, href: `${ROUTES.explore}?q=${encodeURIComponent(query.trim())}`, group: "Search" },
          { id: "s-proj", label: `Search projects for “${query.trim()}”`, icon: Folder, href: `${ROUTES.projects}?q=${encodeURIComponent(query.trim())}`, group: "Search" },
        ]
      : [];
    return [...search, ...matched];
  }, [query]);

  const close = () => {
    setCommandOpen(false);
    setQuery("");
    setIndex(0);
  };
  const go = (c: Command | undefined) => {
    if (!c) return;
    close();
    router.push(c.href);
  };

  let lastGroup = "";
  return (
    <AriaModalOverlay
      isOpen={isOpen}
      onOpenChange={(o) => (o ? setCommandOpen(true) : close())}
      isDismissable
      className="fixed inset-0 z-50 flex items-start justify-center bg-overlay/50 px-4 pt-[12vh] backdrop-blur-sm entering:animate-in entering:fade-in entering:duration-150 exiting:animate-out exiting:fade-out"
    >
      <AriaModal className="w-full max-w-xl overflow-hidden rounded-2xl bg-primary shadow-2xl ring-1 ring-secondary entering:animate-in entering:zoom-in-[0.97] entering:duration-200">
        <AriaDialog aria-label="Command menu" className="outline-hidden">
          <div className="flex items-center gap-3 border-b border-secondary px-4">
            <SearchLg className="size-5 text-fg-quaternary" />
            <input
              // biome-ignore lint/a11y/noAutofocus: a command palette is opened to type into
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setIndex((i) => Math.min(i + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setIndex((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  go(results[index]);
                }
              }}
              placeholder="Search or jump to…"
              aria-label="Search or jump to"
              className="h-14 flex-1 bg-transparent text-md text-primary outline-hidden placeholder:text-placeholder"
            />
            <kbd className="rounded-md px-1.5 py-0.5 text-xs font-medium text-quaternary ring-1 ring-secondary ring-inset">Esc</kbd>
          </div>
          <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox" aria-label="Results">
            {results.map((c, i) => {
              const heading = c.group !== lastGroup ? c.group : null;
              lastGroup = c.group;
              const Icon = c.icon;
              return (
                <li key={c.id} role="presentation">
                  {heading && <p className="px-3 pt-2 pb-1.5 text-xs font-semibold tracking-wide text-quaternary uppercase">{heading}</p>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === index}
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => go(c)}
                    className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors", i === index ? "bg-primary_hover text-primary" : "text-secondary")}
                  >
                    <Icon className={cx("size-5 shrink-0", i === index ? "text-fg-brand-primary" : "text-fg-quaternary")} />
                    <span className="flex-1 truncate font-medium">{c.label}</span>
                    {c.hint && <span className="text-xs text-tertiary">{c.hint}</span>}
                    {i === index && <ArrowRight className="size-4 text-fg-quaternary" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-4 border-t border-secondary px-4 py-2.5 text-xs text-tertiary">
            <span>
              <kbd className="font-semibold">↑↓</kbd> to navigate
            </span>
            <span>
              <kbd className="font-semibold">↵</kbd> to open
            </span>
          </div>
        </AriaDialog>
      </AriaModal>
    </AriaModalOverlay>
  );
}
