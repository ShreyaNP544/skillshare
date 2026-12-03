"use client";

import { Plus } from "@untitledui/icons";
import { useState } from "react";
import {
  createSkill,
  mergeSkills,
  reinstateUser,
  resolveReport,
  revealContactForReport,
  reviewSkill,
  saveAllowedDomains,
  suspendUser,
  updateSkill,
} from "@/actions/admin";
import { ReasonDialog } from "@/components/app/reason-dialog";
import { type SkillOption, SkillSelect } from "@/components/app/skill-select";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useServerAction } from "@/hooks/use-server-action";

export function UserStatusAction({
  userId,
  status,
  name,
}: {
  userId: string;
  status: "ACTIVE" | "SUSPENDED";
  name: string;
}) {
  const dialog = useDisclosure();
  const suspend = useServerAction((reason: string) =>
    suspendUser(userId, reason),
  );
  const reinstate = useServerAction(reinstateUser);
  if (status === "SUSPENDED")
    return (
      <Button
        size="sm"
        color="secondary"
        isLoading={reinstate.isPending}
        onClick={() => reinstate.run(userId)}
      >
        Reinstate
      </Button>
    );
  return (
    <>
      <Button size="sm" color="secondary-destructive" onClick={dialog.open}>
        Suspend
      </Button>
      <ReasonDialog
        isOpen={dialog.isOpen}
        onOpenChange={dialog.onOpenChange}
        title={`Suspend ${name}?`}
        description="They're signed out everywhere and can't log in. Their upcoming sessions are cancelled and the other people are told."
        confirmLabel="Suspend"
        destructive
        required
        isPending={suspend.isPending}
        onConfirm={(reason) => suspend.run(reason).then(dialog.close)}
      />
    </>
  );
}

export function SkillReviewActions({ skillId }: { skillId: string }) {
  const approve = useServerAction((id: string) => reviewSkill(id, "APPROVED"));
  const reject = useServerAction((id: string) => reviewSkill(id, "REJECTED"));
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        isLoading={approve.isPending}
        onClick={() => approve.run(skillId)}
      >
        Approve
      </Button>
      <Button
        size="sm"
        color="secondary"
        isLoading={reject.isPending}
        onClick={() => reject.run(skillId)}
      >
        Reject
      </Button>
    </div>
  );
}

export function SkillCatalogueTools({
  options,
  categories,
}: {
  options: SkillOption[];
  categories: { id: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(
    categories[0]?.id ?? null,
  );
  const [from, setFrom] = useState<string | null>(null);
  const [into, setInto] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [rename, setRename] = useState("");
  const create = useServerAction(createSkill, { onSuccess: () => setName("") });
  const merge = useServerAction(
    (ids: { from: string; into: string }) => mergeSkills(ids.from, ids.into),
    { onSuccess: () => (setFrom(null), setInto(null)) },
  );
  const update = useServerAction(
    (v: { id: string; name: string; categoryId: string }) =>
      updateSkill(v.id, { name: v.name, categoryId: v.categoryId }),
    { onSuccess: () => (setRenameId(null), setRename("")) },
  );
  const catItems = categories.map((c) => ({ id: c.id, label: c.name }));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-secondary">Add a skill</h3>
        <Input label="Name" value={name} onChange={setName} />
        <Select
          label="Category"
          selectedKey={categoryId}
          onSelectionChange={(k) => setCategoryId(k ? String(k) : null)}
          items={catItems}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
        <Button
          iconLeading={Plus}
          isLoading={create.isPending}
          isDisabled={name.trim().length < 2 || !categoryId}
          onClick={() => categoryId && create.run({ name, categoryId })}
        >
          Add
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-secondary">
          Rename / recategorise
        </h3>
        <SkillSelect
          label="Skill"
          options={options}
          value={renameId}
          onChange={(id) => (
            setRenameId(id),
            setRename(options.find((o) => o.id === id)?.name ?? "")
          )}
        />
        <Input label="New name" value={rename} onChange={setRename} />
        <Button
          color="secondary"
          isLoading={update.isPending}
          isDisabled={!renameId || rename.trim().length < 2 || !categoryId}
          onClick={() =>
            renameId &&
            categoryId &&
            update.run({ id: renameId, name: rename, categoryId })
          }
        >
          Save (uses category on the left)
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-secondary">
          Merge duplicates
        </h3>
        <SkillSelect
          label="Merge this skill…"
          options={options}
          value={from}
          onChange={setFrom}
        />
        <SkillSelect
          label="…into this one"
          options={options}
          value={into}
          onChange={setInto}
          exclude={from ? [from] : []}
        />
        <Button
          color="secondary-destructive"
          isLoading={merge.isPending}
          isDisabled={!from || !into}
          onClick={() =>
            from &&
            into &&
            confirm(
              "Merge? Every profile, request and project moves to the second skill.",
            ) &&
            merge.run({ from, into })
          }
        >
          Merge
        </Button>
      </div>
    </div>
  );
}

export function ResolveReport({
  reportId,
  targetType,
}: {
  reportId: string;
  targetType: string;
}) {
  const [status, setStatus] = useState<"RESOLVED" | "DISMISSED">("RESOLVED");
  const [hideTarget, setHide] = useState(false);
  const [suspend, setSuspend] = useState(false);
  const [contact, setContact] = useState<{
    email: string;
    phone: string | null;
    whatsapp: string | null;
  } | null>(null);
  const dialog = useDisclosure();
  const resolve = useServerAction((resolution: string) =>
    resolveReport({
      reportId,
      status,
      resolution,
      hideTarget,
      suspendUser: suspend,
    }),
  );
  const reveal = useServerAction(revealContactForReport, {
    onSuccess: setContact,
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {targetType === "USER" &&
        (contact ? (
          <span className="text-xs text-tertiary">
            {contact.email}
            {contact.phone && ` · ${contact.phone}`}
          </span>
        ) : (
          <Button
            size="sm"
            color="link-gray"
            isLoading={reveal.isPending}
            onClick={() => reveal.run(reportId)}
          >
            View contact (logged)
          </Button>
        ))}
      <Button size="sm" onClick={() => (setStatus("RESOLVED"), dialog.open())}>
        Resolve
      </Button>
      <Button
        size="sm"
        color="secondary"
        onClick={() => (setStatus("DISMISSED"), dialog.open())}
      >
        Dismiss
      </Button>
      <ReasonDialog
        isOpen={dialog.isOpen}
        onOpenChange={dialog.onOpenChange}
        title={status === "RESOLVED" ? "Resolve report" : "Dismiss report"}
        description="The reporter sees this note."
        confirmLabel={status === "RESOLVED" ? "Resolve" : "Dismiss"}
        required
        isPending={resolve.isPending}
        onConfirm={(note) => resolve.run(note).then(dialog.close)}
      >
        {status === "RESOLVED" && targetType !== "USER" && (
          <Checkbox
            label="Hide the reported content"
            isSelected={hideTarget}
            onChange={setHide}
          />
        )}
        {status === "RESOLVED" && targetType === "USER" && (
          <Checkbox
            label="Suspend this user"
            isSelected={suspend}
            onChange={setSuspend}
          />
        )}
      </ReasonDialog>
    </div>
  );
}

export function DomainsForm({ domains }: { domains: string[] }) {
  const [value, setValue] = useState(domains.join(", "));
  const { run, isPending } = useServerAction(saveAllowedDomains);
  return (
    <div className="flex flex-col gap-4">
      <Input
        label="Allowed sign-up domains"
        value={value}
        onChange={setValue}
        placeholder="college.edu, students.college.edu"
        hint="Comma-separated. Leave empty to allow any email."
      />
      <div className="flex justify-end">
        <Button
          isLoading={isPending}
          onClick={() =>
            run(
              value
                .split(",")
                .map((d) => d.trim().replace(/^@/, ""))
                .filter(Boolean),
            )
          }
        >
          Save
        </Button>
      </div>
    </div>
  );
}
