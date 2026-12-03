"use client";

import { FilterLines, Grid01, List, SearchLg } from "@untitledui/icons";
import { type SkillOption, SkillSelect } from "@/components/app/skill-select";
import {
  ButtonGroup,
  ButtonGroupItem,
} from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { YEARS } from "@/constants/app";
import { FORMAT_OPTIONS, SKILL_LEVEL_OPTIONS } from "@/constants/skills";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { useQueryParams } from "@/hooks/use-query-params";
import { useExploreStore } from "@/stores/explore-store";

const ANY = "any";
const withAny = (items: { id: string; label: string }[], label = "Any") => [
  { id: ANY, label },
  ...items,
];

const SORTS = [
  { id: "best", label: "Best match" },
  { id: "rating", label: "Highest rated" },
  { id: "sessions", label: "Most sessions" },
  { id: "soonest", label: "Soonest available" },
];

export function ExploreFilters({
  skills,
  categories,
  departments,
}: {
  skills: SkillOption[];
  categories: { id: string; name: string }[];
  departments: string[];
}) {
  const q = useQueryParams();
  const { view, setView, filtersOpen, toggleFilters } = useExploreStore();
  const setSearch = useDebouncedCallback((v: string) => q.set({ q: v }));

  const select = (
    key: string,
    label: string,
    items: { id: string; label: string }[],
    anyLabel?: string,
  ) => (
    <Select
      label={label}
      selectedKey={q.get(key) || ANY}
      onSelectionChange={(k) => q.set({ [key]: k === ANY ? null : String(k) })}
      items={withAny(items, anyLabel)}
      size="sm"
    >
      {(item) => <Select.Item id={item.id} label={item.label} />}
    </Select>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Input
          className="flex-1"
          icon={SearchLg}
          aria-label="Search"
          placeholder="Search by skill or name…"
          defaultValue={q.get("q")}
          onChange={setSearch}
        />
        <div className="flex items-center gap-2">
          <Button
            color="secondary"
            iconLeading={FilterLines}
            onClick={toggleFilters}
          >
            {filtersOpen ? "Hide filters" : "Filters"}
          </Button>
          <ButtonGroup
            selectedKeys={[view]}
            onSelectionChange={(keys) =>
              setView([...keys][0] === "list" ? "list" : "grid")
            }
            selectionMode="single"
            aria-label="Layout"
          >
            <ButtonGroupItem
              id="grid"
              iconLeading={Grid01}
              aria-label="Grid view"
            />
            <ButtonGroupItem
              id="list"
              iconLeading={List}
              aria-label="List view"
            />
          </ButtonGroup>
        </div>
      </div>

      {filtersOpen && (
        <div className="grid gap-4 rounded-xl bg-primary p-4 ring-1 ring-secondary sm:grid-cols-2 lg:grid-cols-4">
          <SkillSelect
            label="Skill"
            options={skills}
            value={q.get("skill") || null}
            onChange={(id) => q.set({ skill: id })}
            placeholder="Any skill"
          />
          {select(
            "category",
            "Category",
            categories.map((c) => ({ id: c.id, label: c.name })),
          )}
          {select("level", "Minimum level", SKILL_LEVEL_OPTIONS)}
          {select(
            "format",
            "Format",
            FORMAT_OPTIONS.filter((f) => f.id !== "BOTH"),
          )}
          {select(
            "within",
            "Available",
            [
              { id: "7", label: "In the next 7 days" },
              { id: "14", label: "In the next 14 days" },
            ],
            "Any time",
          )}
          {select(
            "department",
            "Department",
            departments.map((d) => ({ id: d, label: d })),
          )}
          {select(
            "year",
            "Year",
            YEARS.map((y) => ({ id: String(y), label: `Year ${y}` })),
          )}
          {select(
            "minRating",
            "Minimum rating",
            ["4.5", "4", "3"].map((r) => ({ id: r, label: `${r}★ and up` })),
          )}
          <div className="sm:col-span-2 lg:col-span-4 flex items-end justify-between gap-3">
            <div className="w-56">
              <Select
                label="Sort by"
                selectedKey={q.get("sort") || "best"}
                onSelectionChange={(k) =>
                  q.set({ sort: k === "best" ? null : String(k) })
                }
                items={SORTS}
                size="sm"
              >
                {(item) => <Select.Item id={item.id} label={item.label} />}
              </Select>
            </div>
            <Button
              color="link-gray"
              size="sm"
              onClick={() =>
                q.set({
                  q: null,
                  skill: null,
                  category: null,
                  level: null,
                  format: null,
                  within: null,
                  department: null,
                  year: null,
                  minRating: null,
                  sort: null,
                })
              }
            >
              Clear all
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Applies the grid/list preference to server-rendered results. */
export function ResultsLayout({ children }: { children: React.ReactNode }) {
  const view = useExploreStore((s) => s.view);
  return (
    <div
      className={
        view === "grid"
          ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          : "flex flex-col gap-3"
      }
    >
      {children}
    </div>
  );
}

export function ExplorePagination({
  page,
  totalPages,
}: {
  page: number;
  totalPages: number;
}) {
  const q = useQueryParams();
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-secondary pt-4">
      <Button
        color="secondary"
        size="sm"
        isDisabled={page <= 1}
        onClick={() => q.set({ page: String(page - 1) })}
      >
        Previous
      </Button>
      <span className="text-sm text-tertiary">
        Page {page} of {totalPages}
      </span>
      <Button
        color="secondary"
        size="sm"
        isDisabled={page >= totalPages}
        onClick={() => q.set({ page: String(page + 1) })}
      >
        Next
      </Button>
    </div>
  );
}
