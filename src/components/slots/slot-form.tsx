"use client";

import { CalendarPlus01 } from "@untitledui/icons";
import { useState } from "react";
import { createSlots } from "@/actions/slots";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { Select } from "@/components/base/select/select";
import { FORMAT_OPTIONS } from "@/constants/skills";
import { MAX_RECURRING_WEEKS } from "@/constants/slots";
import type { SessionFormat } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-server-action";
import { addHours, toLocalInputValue } from "@/utils/date";

const DURATIONS = [30, 45, 60, 90, 120, 180].map((m) => ({
  id: String(m),
  label: m < 60 ? `${m} min` : `${m / 60} hour${m > 60 ? "s" : ""}`,
}));

function defaultStart() {
  const d = addHours(new Date(), 24);
  d.setMinutes(0, 0, 0);
  return toLocalInputValue(d);
}

/** Publish an availability slot (optionally weekly). Times are entered in the browser's local time. */
export function SlotForm({
  offers,
  onDone,
}: {
  offers: { id: string; name: string }[];
  onDone?: () => void;
}) {
  const [start, setStart] = useState(defaultStart);
  const [duration, setDuration] = useState("60");
  const [format, setFormat] = useState<SessionFormat>("ONLINE");
  const [location, setLocation] = useState("");
  const [offerId, setOfferId] = useState<string>("any");
  const [weeks, setWeeks] = useState("1");
  const { run, isPending, fieldError } = useServerAction(createSlots, {
    onSuccess: onDone,
  });

  const submit = () => {
    const startsAt = new Date(start);
    run({
      startsAt: startsAt.toISOString(),
      endsAt: new Date(
        startsAt.getTime() + Number(duration) * 60000,
      ).toISOString(),
      format,
      location,
      offerId: offerId === "any" ? null : offerId,
      repeatWeeks: Number(weeks),
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="slot-start">Starts</Label>
          <input
            id="slot-start"
            type="datetime-local"
            value={start}
            min={toLocalInputValue(new Date())}
            onChange={(e) => setStart(e.target.value)}
            className="w-full rounded-lg bg-primary px-3 py-2 text-md text-primary shadow-xs ring-1 ring-primary outline-hidden ring-inset focus:ring-2 focus:ring-brand"
          />
          {fieldError("startsAt") && (
            <span className="text-sm text-error-primary">
              {fieldError("startsAt")}
            </span>
          )}
        </div>
        <Select
          label="Duration"
          selectedKey={duration}
          onSelectionChange={(k) => setDuration(String(k))}
          items={DURATIONS}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
        <Select
          label="Format"
          selectedKey={format}
          onSelectionChange={(k) => setFormat(k as SessionFormat)}
          items={FORMAT_OPTIONS}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Input
          label={format === "ONLINE" ? "Location (optional)" : "Location"}
          value={location}
          onChange={setLocation}
          placeholder={
            format === "ONLINE"
              ? "Meet link can be added later"
              : "e.g. Library, 2nd floor"
          }
        />
        <Select
          label="For skill"
          selectedKey={offerId}
          onSelectionChange={(k) => setOfferId(String(k))}
          items={[
            { id: "any", label: "Any skill I teach" },
            ...offers.map((o) => ({ id: o.id, label: o.name })),
          ]}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
        <Select
          label="Repeat"
          selectedKey={weeks}
          onSelectionChange={(k) => setWeeks(String(k))}
          items={[
            { id: "1", label: "Does not repeat" },
            ...[2, 4, 8, MAX_RECURRING_WEEKS].map((w) => ({
              id: String(w),
              label: `Weekly for ${w} weeks`,
            })),
          ]}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
      </div>
      <div className="flex justify-end">
        <Button
          iconLeading={CalendarPlus01}
          isLoading={isPending}
          onClick={submit}
        >
          Publish slot
        </Button>
      </div>
    </div>
  );
}
