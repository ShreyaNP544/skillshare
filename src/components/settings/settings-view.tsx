"use client";

import { Eye, Globe02, Lock03, Mail01, Phone01, Shield03 } from "@untitledui/icons";
import { type ReactNode, useState } from "react";
import { changePassword, logoutEverywhere } from "@/actions/auth";
import { updateContact, updateEmailPreferences, updateProfile } from "@/actions/profile";
import { UserAvatar } from "@/components/app/ui";
import { Tab, TabList, Tabs } from "@/components/application/tabs/tabs";
import { Button } from "@/components/base/buttons/button";
import { Form } from "@/components/base/form/form";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { TextArea } from "@/components/base/textarea/textarea";
import { Toggle } from "@/components/base/toggle/toggle";
import { Reveal } from "@/components/motion/reveal";
import { DEPARTMENTS, YEARS } from "@/constants/app";
import { PASSWORD_MIN_LENGTH } from "@/constants/auth";
import { useQueryParams } from "@/hooks/use-query-params";
import { useServerAction } from "@/hooks/use-server-action";
import { cx } from "@/utils/cx";

export type SettingsProfile = {
  name: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  department: string | null;
  year: number | null;
  bio: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  phone: string | null;
  whatsapp: string | null;
  emailNotifications: boolean;
};

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "privacy", label: "Privacy & contact" },
  { id: "notifications", label: "Notifications" },
  { id: "security", label: "Password & security" },
];

/** One settings row: what it is on the left, the fields on the right. */
function Row({ label, description, children }: { label: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-4 border-b border-secondary py-6 last:border-b-0 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8">
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-secondary">{label}</span>
        {description && <span className="text-sm text-tertiary">{description}</span>}
      </div>
      <div className="max-w-xl">{children}</div>
    </div>
  );
}

function SectionHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b border-secondary pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-primary">{title}</h2>
        <p className="text-sm text-tertiary">{description}</p>
      </div>
      {actions && <div className="flex gap-3">{actions}</div>}
    </div>
  );
}

function ProfileTab({ p }: { p: SettingsProfile }) {
  const [form, setForm] = useState({
    name: p.name,
    username: p.username,
    avatarUrl: p.avatarUrl ?? "",
    department: p.department,
    year: p.year,
    bio: p.bio ?? "",
    githubUrl: p.githubUrl ?? "",
    linkedinUrl: p.linkedinUrl ?? "",
    portfolioUrl: p.portfolioUrl ?? "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const { run, isPending, fieldErrors } = useServerAction(updateProfile);
  const dirty = JSON.stringify(form) !== JSON.stringify({ name: p.name, username: p.username, avatarUrl: p.avatarUrl ?? "", department: p.department, year: p.year, bio: p.bio ?? "", githubUrl: p.githubUrl ?? "", linkedinUrl: p.linkedinUrl ?? "", portfolioUrl: p.portfolioUrl ?? "" });
  const save = () => run({ ...form, department: form.department ?? undefined });

  return (
    <Form validationErrors={fieldErrors} onSubmit={(e) => (e.preventDefault(), save())}>
      <SectionHeader
        title="Profile"
        description="This is what other students see on your profile and in search."
        actions={
          <Button type="submit" isLoading={isPending} isDisabled={!dirty}>
            Save changes
          </Button>
        }
      />
      <Row label="Name">
        <Input name="name" aria-label="Name" value={form.name} onChange={(v) => set("name", v)} isRequired />
      </Row>
      <Row label="Username" description="Your public profile address.">
        <div className="flex rounded-lg shadow-xs ring-1 ring-primary ring-inset focus-within:ring-2 focus-within:ring-brand">
          <span className="flex items-center border-r border-primary px-3 text-md text-tertiary">/u/</span>
          <input name="username" aria-label="Username" value={form.username} onChange={(e) => set("username", e.target.value.toLowerCase())} className="min-w-0 flex-1 bg-transparent px-3 py-2 text-md text-primary outline-hidden" />
        </div>
        {fieldErrors.username && <p className="mt-1.5 text-sm text-error-primary">{fieldErrors.username[0]}</p>}
      </Row>
      <Row label="Your photo" description="Shown on your profile, cards and requests.">
        <div className="flex items-center gap-4">
          <UserAvatar name={form.name} src={form.avatarUrl || null} size="xl" />
          <div className="flex flex-1 flex-col gap-2">
            <Input name="avatarUrl" aria-label="Photo URL" placeholder="https://…" value={form.avatarUrl} onChange={(v) => set("avatarUrl", v)} />
            {form.avatarUrl && (
              <Button color="link-gray" size="sm" className="self-start" onClick={() => set("avatarUrl", "")}>
                Remove photo
              </Button>
            )}
          </div>
        </div>
      </Row>
      <Row label="Department and year">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Select aria-label="Department" placeholder="Select department" selectedKey={form.department} onSelectionChange={(k) => set("department", k ? String(k) : null)} items={DEPARTMENTS.map((d) => ({ id: d, label: d }))}>
            {(item) => <Select.Item id={item.id} label={item.label} />}
          </Select>
          <div role="radiogroup" aria-label="Year" className="grid grid-cols-5 gap-1 rounded-lg bg-secondary p-1">
            {YEARS.map((y) => (
              <button key={y} type="button" role="radio" aria-checked={form.year === y} onClick={() => set("year", y)} className={cx("w-9 rounded-md py-1.5 text-sm font-semibold transition-all", form.year === y ? "bg-primary text-primary shadow-xs ring-1 ring-secondary" : "text-tertiary hover:text-secondary")}>
                {y}
              </button>
            ))}
          </div>
        </div>
      </Row>
      <Row label="Bio" description="A line or two about what you teach and what you're learning.">
        <TextArea name="bio" aria-label="Bio" rows={4} value={form.bio} onChange={(v) => set("bio", v.slice(0, 500))} hint={`${500 - form.bio.length} characters left`} />
      </Row>
      <Row label="Links" description="Optional. Shown on your profile.">
        <div className="flex flex-col gap-3">
          <Input name="githubUrl" aria-label="GitHub" icon={Globe02} placeholder="https://github.com/…" value={form.githubUrl} onChange={(v) => set("githubUrl", v)} />
          <Input name="linkedinUrl" aria-label="LinkedIn" icon={Globe02} placeholder="https://linkedin.com/in/…" value={form.linkedinUrl} onChange={(v) => set("linkedinUrl", v)} />
          <Input name="portfolioUrl" aria-label="Portfolio" icon={Globe02} placeholder="https://…" value={form.portfolioUrl} onChange={(v) => set("portfolioUrl", v)} />
        </div>
      </Row>
    </Form>
  );
}

function PrivacyTab({ p }: { p: SettingsProfile }) {
  const [phone, setPhone] = useState(p.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(p.whatsapp ?? "");
  const { run, isPending } = useServerAction(updateContact);
  const dirty = phone !== (p.phone ?? "") || whatsapp !== (p.whatsapp ?? "");
  return (
    <div>
      <SectionHeader
        title="Privacy & contact"
        description="Your contact details are private by default."
        actions={
          <Button isLoading={isPending} isDisabled={!dirty} onClick={() => run({ phone, whatsapp })}>
            Save changes
          </Button>
        }
      />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Eye, title: "Never public", body: "Not on your profile, cards or search results." },
          { icon: Lock03, title: "Shared by you", body: "You choose to share them on a specific accepted session." },
          { icon: Shield03, title: "Revocable", body: "Stop sharing anytime before the session." },
        ].map((x) => (
          <div key={x.title} className="flex flex-col gap-2 rounded-xl bg-secondary_alt p-4 ring-1 ring-secondary">
            <x.icon className="size-5 text-fg-brand-primary" />
            <p className="text-sm font-semibold text-primary">{x.title}</p>
            <p className="text-sm text-tertiary">{x.body}</p>
          </div>
        ))}
      </div>
      <Row label="Email" description="Your login email. Shared only if you choose to.">
        <Input aria-label="Email" icon={Mail01} value={p.email} isReadOnly isDisabled />
      </Row>
      <Row label="Phone">
        <Input aria-label="Phone" icon={Phone01} placeholder="+91 …" value={phone} onChange={setPhone} />
      </Row>
      <Row label="WhatsApp" description="Optional.">
        <Input aria-label="WhatsApp" icon={Phone01} placeholder="+91 …" value={whatsapp} onChange={setWhatsapp} />
      </Row>
    </div>
  );
}

function NotificationsTab({ p }: { p: SettingsProfile }) {
  const [email, setEmail] = useState(p.emailNotifications);
  const { run } = useServerAction(updateEmailPreferences);
  return (
    <div>
      <SectionHeader title="Notifications" description="Choose how we keep you in the loop." />
      <Row label="In-app" description="The bell in the top bar and your notifications page.">
        <Toggle label="Requests, replies and reminders" hint="Always on, so you never miss a request." isSelected isDisabled />
      </Row>
      <Row label="Email" description="Only for things that need you.">
        <Toggle
          label="Important updates by email"
          hint="New requests, accepted or cancelled sessions, and completion reminders."
          isSelected={email}
          onChange={(v) => {
            setEmail(v);
            run(v);
          }}
        />
      </Row>
    </div>
  );
}

function SecurityTab() {
  const [key, setKey] = useState(0);
  const { run, isPending, fieldErrors } = useServerAction(changePassword, { onSuccess: () => setKey((k) => k + 1) });
  return (
    <div>
      <Form
        key={key}
        validationErrors={fieldErrors}
        onSubmit={(e) => {
          e.preventDefault();
          const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          run({ currentPassword: v.currentPassword, password: v.password, confirmPassword: v.confirmPassword });
        }}
      >
        <SectionHeader
          title="Password"
          description="Changing your password signs you out on every other device."
          actions={
            <Button type="submit" isLoading={isPending}>
              Update password
            </Button>
          }
        />
        <Row label="Current password">
          <Input isRequired type="password" name="currentPassword" aria-label="Current password" autoComplete="current-password" />
        </Row>
        <Row label="New password" description={`At least ${PASSWORD_MIN_LENGTH} characters, with a letter and a number.`}>
          <Input isRequired type="password" name="password" aria-label="New password" autoComplete="new-password" />
        </Row>
        <Row label="Confirm new password">
          <Input isRequired type="password" name="confirmPassword" aria-label="Confirm new password" autoComplete="new-password" />
        </Row>
      </Form>
      <div className="mt-10">
        <SectionHeader title="Sessions" description="Lost a device or used a shared computer? End every login, including this one." />
        <Row label="All devices">
          <form action={logoutEverywhere}>
            <Button type="submit" color="secondary-destructive">
              Log out on all devices
            </Button>
          </form>
        </Row>
      </div>
    </div>
  );
}

export function SettingsView({ profile }: { profile: SettingsProfile }) {
  const q = useQueryParams();
  const tab = TABS.some((t) => t.id === q.get("tab")) ? q.get("tab") : "profile";
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-display-xs font-semibold tracking-tight text-primary md:text-display-sm">Settings</h1>
        <p className="text-md text-tertiary">Manage your profile, privacy and account.</p>
      </div>
      <Tabs selectedKey={tab} onSelectionChange={(k) => q.set({ tab: k === "profile" ? null : String(k) })}>
        <TabList type="underline" size="sm" items={TABS} className="overflow-x-auto">
          {(t) => <Tab id={t.id} label={t.label} />}
        </TabList>
      </Tabs>
      <Reveal key={tab} className="rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary md:p-8">
        {tab === "profile" && <ProfileTab p={profile} />}
        {tab === "privacy" && <PrivacyTab p={profile} />}
        {tab === "notifications" && <NotificationsTab p={profile} />}
        {tab === "security" && <SecurityTab />}
      </Reveal>
    </div>
  );
}
