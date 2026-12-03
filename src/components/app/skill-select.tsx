"use client";

import { useMemo } from "react";
import { Select } from "@/components/base/select/select";

export type SkillOption = {
  id: string;
  name: string;
  category?: string;
  pending?: boolean;
};

/** Searchable skill picker over the catalogue (Untitled UI ComboBox). */
export function SkillSelect({
  options,
  value,
  onChange,
  label = "Skill",
  placeholder = "Search skills…",
  hint,
  isInvalid,
  isDisabled,
  exclude = [],
}: {
  options: SkillOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  placeholder?: string;
  hint?: string;
  isInvalid?: boolean;
  isDisabled?: boolean;
  exclude?: string[];
}) {
  const items = useMemo(
    () =>
      options
        .filter((o) => !exclude.includes(o.id) || o.id === value)
        .map((o) => ({
          id: o.id,
          label: o.name,
          supportingText: o.pending ? "pending review" : o.category,
        })),
    [options, exclude, value],
  );
  return (
    <Select.ComboBox
      label={label}
      placeholder={placeholder}
      shortcut={false}
      items={items}
      selectedKey={value}
      onSelectionChange={(k) => onChange(k ? String(k) : null)}
      hint={hint}
      isInvalid={isInvalid}
      isDisabled={isDisabled}
    >
      {(item) => (
        <Select.Item
          id={item.id}
          label={item.label}
          supportingText={item.supportingText}
        />
      )}
    </Select.ComboBox>
  );
}
