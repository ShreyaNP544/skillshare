"use client";

import { X } from "@untitledui/icons";
import { useState } from "react";
import { createProject, updateProject } from "@/actions/projects";
import { type SkillOption, SkillSelect } from "@/components/app/skill-select";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { TextArea } from "@/components/base/textarea/textarea";
import type { ProjectStatus } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-server-action";
import type { ProjectInput } from "@/schemas/domain";
import type { ActionResult } from "@/types/action";

const STATUSES = [
  { id: "RECRUITING", label: "Recruiting" },
  { id: "IN_PROGRESS", label: "In progress" },
  { id: "DONE", label: "Done" },
];

type Initial = {
  id?: string;
  title: string;
  description: string;
  teamSize: number;
  status: ProjectStatus;
  skills: { id: string; name: string }[];
};

export function ProjectForm({
  options,
  initial,
  onDone,
}: {
  options: SkillOption[];
  initial?: Initial;
  onDone?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [teamSize, setTeamSize] = useState(String(initial?.teamSize ?? 3));
  const [status, setStatus] = useState<ProjectStatus>(
    initial?.status ?? "RECRUITING",
  );
  const [skills, setSkills] = useState(initial?.skills ?? []);
  const action = (input: ProjectInput): Promise<ActionResult<unknown>> =>
    initial?.id ? updateProject(initial.id, input) : createProject(input);
  const { run, isPending, fieldError } = useServerAction(action, {
    onSuccess: onDone,
  });

  return (
    <div className="flex flex-col gap-5">
      <Input
        label="Title"
        isRequired
        value={title}
        onChange={setTitle}
        placeholder="e.g. Campus lost & found app"
        hint={fieldError("title")}
        isInvalid={Boolean(fieldError("title"))}
      />
      <TextArea
        label="Description"
        isRequired
        rows={5}
        value={description}
        onChange={setDescription}
        placeholder="What are you building, and who are you looking for?"
        hint={fieldError("description")}
        isInvalid={Boolean(fieldError("description"))}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <Input
          label="Team size (including you)"
          type="number"
          value={teamSize}
          onChange={setTeamSize}
        />
        <Select
          label="Status"
          selectedKey={status}
          onSelectionChange={(k) => setStatus(k as ProjectStatus)}
          items={STATUSES}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
      </div>
      <div className="flex flex-col gap-2">
        <SkillSelect
          label="Skills needed"
          options={options}
          value={null}
          exclude={skills.map((s) => s.id)}
          onChange={(id) => {
            const opt = options.find((o) => o.id === id);
            if (opt && skills.length < 10)
              setSkills((cur) => [...cur, { id: opt.id, name: opt.name }]);
          }}
          hint={fieldError("skillIds")}
          isInvalid={Boolean(fieldError("skillIds"))}
        />
        <div className="flex flex-wrap gap-2">
          {skills.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() =>
                setSkills((cur) => cur.filter((x) => x.id !== s.id))
              }
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary hover:bg-secondary_hover"
              aria-label={`Remove ${s.name}`}
            >
              {s.name} <X className="size-3.5" />
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          isLoading={isPending}
          onClick={() =>
            run({
              title,
              description,
              teamSize: Number(teamSize),
              status,
              skillIds: skills.map((s) => s.id),
            })
          }
        >
          {initial?.id ? "Save changes" : "Publish project"}
        </Button>
      </div>
    </div>
  );
}
