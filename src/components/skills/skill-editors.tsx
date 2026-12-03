"use client";

import { Plus, Trash01 } from "@untitledui/icons";
import { useState } from "react";
import {
  removeOffer,
  removeWant,
  saveOffer,
  saveWant,
  suggestSkill,
} from "@/actions/skills";
import { type SkillOption, SkillSelect } from "@/components/app/skill-select";
import { SkillBadge } from "@/components/app/ui";
import {
  Dialog,
  Modal,
  ModalOverlay,
} from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { TextArea } from "@/components/base/textarea/textarea";
import {
  FORMAT_LABEL,
  FORMAT_OPTIONS,
  LEVEL_LABEL,
  SKILL_LEVEL_OPTIONS,
} from "@/constants/skills";
import type { SessionFormat, SkillLevel } from "@/generated/prisma/enums";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useServerAction } from "@/hooks/use-server-action";

export type OfferRow = {
  skillId: string;
  level: SkillLevel;
  format: SessionFormat;
  description: string | null;
  hidden: boolean;
  skill: { name: string; status: string };
};
export type WantRow = {
  skillId: string;
  currentLevel: SkillLevel;
  targetLevel: SkillLevel;
  note: string | null;
  skill: { name: string; status: string };
};
export type Categories = { id: string; name: string }[];

function LevelSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: SkillLevel;
  onChange: (v: SkillLevel) => void;
}) {
  return (
    <Select
      label={label}
      selectedKey={value}
      onSelectionChange={(k) => onChange(k as SkillLevel)}
      items={SKILL_LEVEL_OPTIONS}
    >
      {(item) => <Select.Item id={item.id} label={item.label} />}
    </Select>
  );
}

/** "Can't find it?" → suggest a new skill (pending admin review) and select it. */
function SuggestSkill({
  categories,
  onCreated,
}: {
  categories: Categories;
  onCreated: (opt: SkillOption) => void;
}) {
  const dialog = useDisclosure();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(
    categories[0]?.id ?? null,
  );
  const { run, isPending } = useServerAction(suggestSkill, {
    onSuccess: (s) => {
      onCreated({ id: s.id, name: s.name, pending: true });
      setName("");
      dialog.close();
    },
  });
  return (
    <>
      <Button color="link-color" size="sm" onClick={dialog.open}>
        Can't find your skill? Suggest it
      </Button>
      <ModalOverlay
        isOpen={dialog.isOpen}
        onOpenChange={dialog.onOpenChange}
        isDismissable
      >
        <Modal className="max-w-md">
          <Dialog aria-label="Suggest a skill">
            <div className="flex w-full flex-col gap-5 p-6">
              <div>
                <h2 className="text-lg font-semibold text-primary">
                  Suggest a skill
                </h2>
                <p className="text-sm text-tertiary">
                  You can use it on your profile right away. It appears in
                  search after an admin approves it.
                </p>
              </div>
              <Input
                label="Skill name"
                value={name}
                onChange={setName}
                placeholder="e.g. Rust"
              />
              <Select
                label="Category"
                selectedKey={categoryId}
                onSelectionChange={(k) => setCategoryId(k ? String(k) : null)}
                items={categories.map((c) => ({ id: c.id, label: c.name }))}
              >
                {(item) => <Select.Item id={item.id} label={item.label} />}
              </Select>
              <div className="flex justify-end gap-3">
                <Button color="secondary" onClick={dialog.close}>
                  Cancel
                </Button>
                <Button
                  isLoading={isPending}
                  isDisabled={name.trim().length < 2 || !categoryId}
                  onClick={() => categoryId && run({ name, categoryId })}
                >
                  Suggest
                </Button>
              </div>
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

export function OfferEditor({
  offers,
  options: initialOptions,
  categories,
}: {
  offers: OfferRow[];
  options: SkillOption[];
  categories: Categories;
}) {
  const [options, setOptions] = useState(initialOptions);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [level, setLevel] = useState<SkillLevel>("INTERMEDIATE");
  const [format, setFormat] = useState<SessionFormat>("BOTH");
  const [description, setDescription] = useState("");
  const save = useServerAction(saveOffer, {
    onSuccess: () => (setSkillId(null), setDescription("")),
  });
  const remove = useServerAction(removeOffer);

  return (
    <div className="flex flex-col gap-6">
      {offers.length > 0 && (
        <ul className="flex flex-col divide-y divide-secondary rounded-xl ring-1 ring-secondary">
          {offers.map((o) => (
            <li
              key={o.skillId}
              className="flex items-start justify-between gap-4 p-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <SkillBadge
                    name={o.skill.name}
                    level={o.level}
                    pending={o.skill.status === "PENDING"}
                  />
                  <span className="text-sm text-tertiary">
                    {FORMAT_LABEL[o.format]}
                  </span>
                  {o.hidden && (
                    <span className="text-sm text-error-primary">
                      Hidden by an admin
                    </span>
                  )}
                </div>
                {o.description && (
                  <p className="text-sm text-tertiary">{o.description}</p>
                )}
              </div>
              <Button
                color="tertiary"
                size="sm"
                iconLeading={Trash01}
                aria-label={`Remove ${o.skill.name}`}
                isLoading={remove.isPending}
                onClick={() => remove.run(o.skillId)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-4 rounded-xl bg-secondary p-4">
        <p className="text-sm font-semibold text-secondary">
          Add a skill you can teach
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <SkillSelect
            options={options}
            value={skillId}
            onChange={setSkillId}
            exclude={offers.map((o) => o.skillId)}
          />
          <LevelSelect label="Your level" value={level} onChange={setLevel} />
          <Select
            label="Format"
            selectedKey={format}
            onSelectionChange={(k) => setFormat(k as SessionFormat)}
            items={FORMAT_OPTIONS}
          >
            {(item) => <Select.Item id={item.id} label={item.label} />}
          </Select>
        </div>
        <TextArea
          label="What can you help with? (optional)"
          rows={2}
          value={description}
          onChange={setDescription}
          placeholder="e.g. Hooks, state management, debugging"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SuggestSkill
            categories={categories}
            onCreated={(opt) => (
              setOptions((o) => [...o, opt]), setSkillId(opt.id)
            )}
          />
          <Button
            iconLeading={Plus}
            isDisabled={!skillId}
            isLoading={save.isPending}
            onClick={() =>
              skillId && save.run({ skillId, level, format, description })
            }
          >
            Add skill
          </Button>
        </div>
      </div>
    </div>
  );
}

export function WantEditor({
  wants,
  options: initialOptions,
  categories,
}: {
  wants: WantRow[];
  options: SkillOption[];
  categories: Categories;
}) {
  const [options, setOptions] = useState(initialOptions);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [currentLevel, setCurrent] = useState<SkillLevel>("BEGINNER");
  const [targetLevel, setTarget] = useState<SkillLevel>("INTERMEDIATE");
  const [note, setNote] = useState("");
  const save = useServerAction(saveWant, {
    onSuccess: () => (setSkillId(null), setNote("")),
  });
  const remove = useServerAction(removeWant);

  return (
    <div className="flex flex-col gap-6">
      {wants.length > 0 && (
        <ul className="flex flex-col divide-y divide-secondary rounded-xl ring-1 ring-secondary">
          {wants.map((w) => (
            <li
              key={w.skillId}
              className="flex items-start justify-between gap-4 p-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <SkillBadge
                    name={w.skill.name}
                    pending={w.skill.status === "PENDING"}
                  />
                  <span className="text-sm text-tertiary">
                    {LEVEL_LABEL[w.currentLevel]} → {LEVEL_LABEL[w.targetLevel]}
                  </span>
                </div>
                {w.note && <p className="text-sm text-tertiary">{w.note}</p>}
              </div>
              <Button
                color="tertiary"
                size="sm"
                iconLeading={Trash01}
                aria-label={`Remove ${w.skill.name}`}
                isLoading={remove.isPending}
                onClick={() => remove.run(w.skillId)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-4 rounded-xl bg-secondary p-4">
        <p className="text-sm font-semibold text-secondary">
          Add a skill you want to learn
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <SkillSelect
            options={options}
            value={skillId}
            onChange={setSkillId}
            exclude={wants.map((w) => w.skillId)}
          />
          <LevelSelect
            label="Current level"
            value={currentLevel}
            onChange={setCurrent}
          />
          <LevelSelect
            label="Target level"
            value={targetLevel}
            onChange={setTarget}
          />
        </div>
        <TextArea
          label="Goal (optional)"
          rows={2}
          value={note}
          onChange={setNote}
          placeholder="e.g. Preparing for an internship interview"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SuggestSkill
            categories={categories}
            onCreated={(opt) => (
              setOptions((o) => [...o, opt]), setSkillId(opt.id)
            )}
          />
          <Button
            iconLeading={Plus}
            isDisabled={!skillId}
            isLoading={save.isPending}
            onClick={() =>
              skillId && save.run({ skillId, currentLevel, targetLevel, note })
            }
          >
            Add goal
          </Button>
        </div>
      </div>
    </div>
  );
}
