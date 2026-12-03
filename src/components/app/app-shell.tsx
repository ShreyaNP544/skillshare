"use client";

import {
  BarChart03,
  BookOpen01,
  Calendar,
  ChevronLeftDouble,
  ChevronSelectorVertical,
  Compass03,
  Flag01,
  Folder,
  HomeLine,
  LogOut01,
  Menu02,
  MessageSquare02,
  SearchLg,
  Settings01,
  Stars02,
  Tag01,
  User01,
  Users01,
  XClose,
} from "@untitledui/icons";
import { usePathname } from "next/navigation";
import { type FC, type ReactNode, Suspense, useTransition } from "react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  DialogTrigger as AriaDialogTrigger,
  Link as AriaLink,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuTrigger as AriaMenuTrigger,
  Modal as AriaModal,
  ModalOverlay as AriaModalOverlay,
  Popover as AriaPopover,
  Separator as AriaSeparator,
} from "react-aria-components";
import { logout } from "@/actions/auth";
import { Tooltip } from "@/components/base/tooltip/tooltip";
import { ROUTES } from "@/constants/routes";
import { useSessionStore } from "@/stores/session-store";
import { useUiStore } from "@/stores/ui-store";
import { cx } from "@/utils/cx";
import { Breadcrumbs } from "./breadcrumbs";
import { CommandMenu } from "./command-menu";
import { Logo } from "./logo";
import { NotificationMenu } from "./notification-menu";
import { UserAvatar } from "./ui";

type Item = { label: string; href: string; icon: FC<{ className?: string }>; badge?: "incoming" };
type Section = { title: string; items: Item[] };

const SECTIONS: Section[] = [
  {
    title: "Discover",
    items: [
      { label: "Dashboard", href: ROUTES.dashboard, icon: HomeLine },
      { label: "Matches for you", href: ROUTES.matches, icon: Stars02 },
      { label: "Explore", href: ROUTES.explore, icon: Compass03 },
    ],
  },
  {
    title: "Sessions",
    items: [
      { label: "Requests", href: ROUTES.requests, icon: MessageSquare02, badge: "incoming" },
      { label: "Availability", href: ROUTES.availability, icon: Calendar },
    ],
  },
  {
    title: "Community",
    items: [
      { label: "Projects", href: ROUTES.projects, icon: Folder },
      { label: "My skills", href: ROUTES.skills, icon: BookOpen01 },
    ],
  },
];

const ADMIN: Section = {
  title: "Admin",
  items: [
    { label: "Overview", href: ROUTES.admin, icon: BarChart03 },
    { label: "Users", href: ROUTES.adminUsers, icon: Users01 },
    { label: "Skill catalogue", href: ROUTES.adminSkills, icon: Tag01 },
    { label: "Reports", href: ROUTES.adminReports, icon: Flag01 },
  ],
};

const ALL_HREFS = [...SECTIONS, ADMIN].flatMap((s) => s.items.map((i) => i.href)).concat(ROUTES.settings);

function useActiveHref() {
  const pathname = usePathname();
  return ALL_HREFS.filter((h) => pathname === h || pathname.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
}

// ───────────────────────────── Nav item ─────────────────────────────

function NavLink({ item, active }: { item: Item; active: boolean }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const incoming = useSessionStore((s) => s.incoming);
  const count = item.badge === "incoming" ? incoming : 0;
  const Icon = item.icon;
  return (
    <Tooltip title={item.label} placement="right" offset={14} isDisabled={!collapsed} delay={150}>
      <AriaLink
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "group/nav relative flex h-10 items-center gap-3 rounded-lg px-[15px] text-sm font-semibold outline-focus-ring transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2",
          active ? "bg-active text-primary" : "text-secondary hover:bg-primary_hover hover:text-primary",
        )}
      >
        <Icon className={cx("size-5 shrink-0 transition-colors", active ? "text-fg-brand-primary" : "text-fg-quaternary group-hover/nav:text-fg-quaternary_hover")} />
        <span className="truncate whitespace-nowrap transition-opacity duration-200 collapsed:pointer-events-none collapsed:opacity-0">{item.label}</span>
        {count > 0 && (
          <>
            <span className="ml-auto rounded-full bg-brand-solid px-2 py-0.5 text-xs font-semibold text-white tabular-nums transition-opacity collapsed:opacity-0">{count}</span>
            <span className="absolute top-2 left-[34px] hidden size-2 rounded-full bg-brand-solid ring-2 ring-[var(--color-bg-primary)] collapsed:block" />
          </>
        )}
      </AriaLink>
    </Tooltip>
  );
}

function NavSections({ active }: { active?: string }) {
  const role = useSessionStore((s) => s.user?.role);
  const sections = role === "ADMIN" ? [...SECTIONS, ADMIN] : SECTIONS;
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-0.5">
          <div className="relative mb-1 h-5 px-[15px]">
            <span className="text-xs font-semibold tracking-wide text-quaternary uppercase transition-opacity duration-200 collapsed:opacity-0">{section.title}</span>
            <span className="absolute inset-x-3 top-1/2 h-px bg-border-secondary opacity-0 transition-opacity duration-200 collapsed:opacity-100" />
          </div>
          {section.items.map((item) => (
            <NavLink key={item.href} item={item} active={active === item.href} />
          ))}
        </div>
      ))}
    </nav>
  );
}

// ───────────────────────────── Account ─────────────────────────────

function AccountMenu() {
  const user = useSessionStore((s) => s.user);
  const [, startTransition] = useTransition();
  if (!user) return <div className="h-14 animate-pulse rounded-xl bg-secondary" />;
  return (
    <AriaMenuTrigger>
      <AriaButton className="flex w-full items-center gap-3 rounded-xl p-2 text-left outline-focus-ring transition-colors hover:bg-primary_hover focus-visible:outline-2 pressed:bg-primary_hover">
        <UserAvatar name={user.name} src={user.avatarUrl} size="md" className="shrink-0" />
        <span className="min-w-0 flex-1 transition-opacity duration-200 collapsed:opacity-0">
          <span className="block truncate text-sm font-semibold text-primary">{user.name}</span>
          <span className="block truncate text-sm text-tertiary">{user.email}</span>
        </span>
        <ChevronSelectorVertical className="size-4 shrink-0 text-fg-quaternary transition-opacity collapsed:opacity-0" />
      </AriaButton>
      <AriaPopover placement="top start" offset={8} className="w-60 origin-bottom-left rounded-xl bg-primary p-1.5 shadow-lg ring-1 ring-secondary outline-hidden entering:animate-in entering:fade-in entering:zoom-in-95 exiting:animate-out exiting:fade-out">
        <AriaMenu
          className="outline-hidden"
          onAction={(key) => {
            if (key === "logout") startTransition(() => logout());
          }}
        >
          <AriaMenuItem href={ROUTES.profile(user.username)} className={menuItem}>
            <User01 className="size-4 text-fg-quaternary" /> View profile
          </AriaMenuItem>
          <AriaMenuItem href={ROUTES.settings} className={menuItem}>
            <Settings01 className="size-4 text-fg-quaternary" /> Settings
          </AriaMenuItem>
          <AriaSeparator className="my-1 h-px bg-border-secondary" />
          <AriaMenuItem id="logout" className={menuItem}>
            <LogOut01 className="size-4 text-fg-quaternary" /> Log out
          </AriaMenuItem>
        </AriaMenu>
      </AriaPopover>
    </AriaMenuTrigger>
  );
}

const menuItem =
  "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-secondary outline-hidden focus:bg-primary_hover hover:bg-primary_hover";

// ───────────────────────────── Sidebar ─────────────────────────────

function ActiveNav({ part }: { part: "main" | "settings" }) {
  const active = useActiveHref();
  return part === "main" ? <NavSections active={active} /> : <NavLink item={SETTINGS_ITEM} active={active === ROUTES.settings} />;
}

const SETTINGS_ITEM: Item = { label: "Settings", href: ROUTES.settings, icon: Settings01 };

function SidebarBody() {
  return (
    <div className="flex h-full flex-col gap-6 overflow-x-hidden overflow-y-auto px-3 pt-5 pb-4">
      <div className="flex h-8 items-center justify-between px-[11px]">
        <AriaLink href={ROUTES.dashboard} aria-label="CampusBridge home" className="rounded-md outline-focus-ring focus-visible:outline-2">
          <Logo textClassName="transition-opacity duration-200 collapsed:opacity-0" />
        </AriaLink>
      </div>
      <Suspense fallback={<NavSections />}>
        <ActiveNav part="main" />
      </Suspense>
      <div className="mt-auto flex flex-col gap-3">
        <Suspense fallback={<NavLink item={SETTINGS_ITEM} active={false} />}>
          <ActiveNav part="settings" />
        </Suspense>
        <div className="border-t border-secondary pt-3">
          <AccountMenu />
        </div>
      </div>
    </div>
  );
}

function DesktopSidebar() {
  const toggle = useUiStore((s) => s.toggleSidebar);
  const onToggle = () => {
    toggle();
    const collapsed = useUiStore.getState().sidebarCollapsed;
    if (collapsed) document.documentElement.dataset.sidebar = "collapsed";
    else delete document.documentElement.dataset.sidebar;
  };
  return (
    <aside
      style={{ width: "var(--sidebar-w)" }}
      className="sb-desktop group/sb fixed inset-y-0 left-0 z-30 hidden border-r border-secondary bg-primary transition-[width] duration-300 ease-premium lg:block"
    >
      <SidebarBody />
      <button
        type="button"
        onClick={onToggle}
        aria-label="Toggle sidebar"
        className="absolute top-6 -right-3 flex size-6 items-center justify-center rounded-full bg-primary text-fg-quaternary opacity-0 shadow-xs ring-1 ring-secondary transition-all duration-200 group-hover/sb:opacity-100 hover:text-fg-secondary focus-visible:opacity-100 collapsed:opacity-100"
      >
        <ChevronLeftDouble className="size-3.5 transition-transform duration-300 collapsed:rotate-180" />
      </button>
    </aside>
  );
}

function MobileNav() {
  return (
    <AriaDialogTrigger>
      <AriaButton aria-label="Open menu" className="rounded-lg p-2 text-fg-secondary outline-focus-ring hover:bg-primary_hover focus-visible:outline-2 lg:hidden">
        <Menu02 className="size-5" />
      </AriaButton>
      <AriaModalOverlay isDismissable className="fixed inset-0 z-50 bg-overlay/60 backdrop-blur-sm entering:animate-in entering:fade-in exiting:animate-out exiting:fade-out lg:hidden">
        {({ state }) => (
          <AriaModal className="h-dvh w-72 bg-primary shadow-xl entering:animate-in entering:slide-in-from-left exiting:animate-out exiting:slide-out-to-left">
            <AriaDialog aria-label="Navigation" className="relative h-full outline-hidden">
              <AriaButton aria-label="Close menu" onPress={() => state.close()} className="absolute top-5 right-3 z-10 rounded-lg p-1.5 text-fg-quaternary hover:bg-primary_hover">
                <XClose className="size-5" />
              </AriaButton>
              <SidebarBody />
            </AriaDialog>
          </AriaModal>
        )}
      </AriaModalOverlay>
    </AriaDialogTrigger>
  );
}

// ───────────────────────────── Top bar ─────────────────────────────

function SearchButton() {
  const open = useUiStore((s) => s.setCommandOpen);
  return (
    <button
      type="button"
      onClick={() => open(true)}
      className="group flex h-10 w-full max-w-sm items-center gap-2.5 rounded-lg bg-primary px-3 text-sm text-placeholder shadow-xs ring-1 ring-primary outline-focus-ring transition-colors ring-inset hover:bg-primary_hover focus-visible:outline-2 max-sm:w-10 max-sm:justify-center max-sm:px-0"
    >
      <SearchLg className="size-5 shrink-0 text-fg-quaternary" />
      <span className="flex-1 text-left max-sm:hidden">Search people, skills, pages…</span>
      <kbd className="rounded-md px-1.5 py-0.5 font-body text-xs font-medium text-quaternary ring-1 ring-secondary ring-inset max-sm:hidden">⌘K</kbd>
    </button>
  );
}

function TopBar() {
  return (
    <header className="sticky top-0 z-20 border-b border-secondary bg-primary/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 md:px-8">
        <MobileNav />
        <div className="lg:hidden">
          <Logo showText={false} />
        </div>
        <div className="hidden min-w-0 flex-1 md:block">
          <Suspense fallback={null}>
            <Breadcrumbs />
          </Suspense>
        </div>
        <div className="flex flex-1 items-center justify-end gap-2 md:flex-none">
          <SearchButton />
          <NotificationMenu />
        </div>
      </div>
    </header>
  );
}

// ───────────────────────────── Shell ─────────────────────────────

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-secondary_alt">
      <DesktopSidebar />
      <div className="transition-[padding] duration-300 ease-premium lg:pl-(--sidebar-w)">
        <TopBar />
        <main className="mx-auto w-full max-w-7xl px-4 pt-8 pb-16 md:px-8">{children}</main>
      </div>
      <CommandMenu />
    </div>
  );
}
