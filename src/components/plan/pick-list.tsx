"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";

export type PickOption = { value: string; label: string };
export type PickGroup = { label: string; options: PickOption[] };
export type Pick = { value: string; label: string; count: number };

export const fieldClass =
  "h-11 rounded-md border border-input bg-background px-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:text-sm";

type Props = {
  label: string;
  groups: PickGroup[];
  picks: Pick[];
  /** Hide the count boxes where a count means nothing, as on the counter chart. */
  showCounts?: boolean;
  emptyText: string;
  onAdd: (value: string) => void;
  onCount: (value: string, count: number) => void;
  onRemove: (value: string) => void;
};

function clampCount(text: string): number {
  const count = Math.floor(Number(text));
  return Number.isFinite(count) ? Math.min(9999, Math.max(1, count)) : 1;
}

/** A dropdown with an Add button, and the list of what has been added. */
export function PickList({ label, groups, picks, showCounts = true, emptyText, ...on }: Props) {
  const id = useId();
  const [selected, setSelected] = useState("");
  const picked = new Set(picks.map((pick) => pick.value));
  const canAdd = selected !== "" && !picked.has(selected);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <label htmlFor={id} className="flex flex-col gap-1 text-sm font-medium">
          {label}
          <select id={id} className={`${fieldClass} w-full sm:w-auto`} value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Choose…</option>
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value} disabled={picked.has(option.value)}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          disabled={!canAdd}
          onClick={() => {
            on.onAdd(selected);
            setSelected("");
          }}
        >
          Add
        </Button>
      </div>
      {picks.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {picks.map((pick) => (
            <li key={pick.value} className="flex flex-wrap items-center gap-2 text-sm">
              {showCounts ? (
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min={1}
                  max={9999}
                  aria-label={`How many ${pick.label}`}
                  className={`${fieldClass} w-20`}
                  value={pick.count}
                  onChange={(e) => on.onCount(pick.value, clampCount(e.target.value))}
                />
              ) : null}
              <span className="font-medium">{pick.label}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => on.onRemove(pick.value)}>
                Remove<span className="sr-only"> {pick.label}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
