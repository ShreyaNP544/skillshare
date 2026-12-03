"use client";

import { Check, Plus, SearchLg, XClose } from "@untitledui/icons";
import { useMemo, useRef, useState } from "react";
import { LEVEL_LABEL, SKILL_LEVELS } from "@/constants/skills";
import type { SkillLevel } from "@/generated/prisma/enums";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { cx } from "@/utils/cx";

export type PickerCategory = { id: string; name: string; skills: { id: string; name: string }[] };

/** Four-step segmented control for skill levels. */
export function LevelSegments({ value, onChange, label, options = SKILL_LEVELS }: { value: SkillLevel; onChange: (l: SkillLevel) => void; label: string; options?: SkillLevel[] }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-secondary p-0.5">
      {options.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={value === l}
          onClick={() => onChange(l)}
          className={cx(
            "rounded-md px-2.5 py-1 text-xs font-semibold transition-all duration-200",
            value === l ? "bg-primary text-primary shadow-xs ring-1 ring-secondary" : "text-tertiary hover:text-secondary",
          )}
        >
          {LEVEL_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

/**
 * Quick-pick skills as chips (Popular + categories + search), then fine-tune each pick's level.
 * Recognition over recall: people pick faster from options than from an empty search box.
 */
export function SkillPicker({
  categories,
  popularIds,
  picks,
  onToggle,
  onLevel,
  levelLabel,
  defaultLevel,
  max = 8,
}: {
  categories: PickerCategory[];
  popularIds: string[];
  picks: Record<string, SkillLevel>;
  onToggle: (id: string) => void;
  onLevel: (id: string, level: SkillLevel) => void;
  levelLabel: string;
  defaultLevel: SkillLevel;
  max?: number;
}) {
  const [tab, setTab] = useState("popular");
  const [query, setQuery] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map(categories.flatMap((c) => c.skills.map((s) => [s.id, s.name] as const))), [categories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) return categories.flatMap((c) => c.skills).filter((s) => s.name.toLowerCase().includes(q));
    if (tab === "popular") return popularIds.flatMap((id) => (byId.has(id) ? [{ id, name: byId.get(id) as string }] : []));
    return categories.find((c) => c.id === tab)?.skills ?? [];
  }, [query, tab, categories, popularIds, byId]);

  useGSAP(
    () => {
      if (!gridRef.current || prefersReducedMotion()) return;
      gsap.from(gridRef.current.children, { autoAlpha: 0, y: 6, duration: MOTION.fast, stagger: 0.015, ease: MOTION.ease, clearProps: "all" });
    },
    { dependencies: [tab, query], scope: gridRef },
  );

  const picked = Object.keys(picks);
  const full = picked.length >= max;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <label className="flex h-11 items-center gap-2.5 rounded-lg bg-primary px-3 shadow-xs ring-1 ring-primary ring-inset focus-within:ring-2 focus-within:ring-brand">
          <SearchLg className="size-5 text-fg-quaternary" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search skills…" aria-label="Search skills" className="flex-1 bg-transparent text-md text-primary outline-hidden placeholder:text-placeholder" />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="text-fg-quaternary hover:text-fg-secondary">
              <XClose className="size-4" />
            </button>
          )}
        </label>
        {!query && (
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Skill categories">
            {[{ id: "popular", name: "Popular" }, ...categories].map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={tab === c.id}
                onClick={() => setTab(c.id)}
                className={cx(
                  "shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors",
                  tab === c.id ? "bg-brand-solid text-white" : "text-tertiary hover:bg-primary_hover hover:text-secondary",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={gridRef} className="flex min-h-[88px] flex-wrap content-start gap-2">
        {visible.length === 0 && <p className="text-sm text-tertiary">No skills match “{query}”. You can suggest new skills later from My skills.</p>}
        {visible.map((s) => {
          const on = Boolean(picks[s.id]);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => onToggle(s.id)}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition-all duration-200 ring-inset active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40",
                on ? "bg-brand-secondary text-brand-secondary ring-brand" : "bg-primary text-secondary ring-primary hover:bg-primary_hover",
              )}
            >
              {on ? <Check className="size-4" /> : <Plus className="size-4 text-fg-quaternary" />}
              {s.name}
            </button>
          );
        })}
      </div>

      {picked.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl bg-secondary_alt p-3 ring-1 ring-secondary">
          <p className="px-1 text-xs font-semibold tracking-wide text-quaternary uppercase">
            {levelLabel} · {picked.length}/{max}
          </p>
          <ul className="flex flex-col">
            {picked.map((id) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-1.5">
                <span className="text-sm font-semibold text-primary">{byId.get(id) ?? "Skill"}</span>
                <div className="flex items-center gap-2">
                  <LevelSegments label={`${levelLabel} for ${byId.get(id)}`} value={picks[id] ?? defaultLevel} onChange={(l) => onLevel(id, l)} />
                  <button type="button" aria-label={`Remove ${byId.get(id)}`} onClick={() => onToggle(id)} className="rounded-md p-1 text-fg-quaternary hover:bg-primary_hover hover:text-fg-secondary">
                    <XClose className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
