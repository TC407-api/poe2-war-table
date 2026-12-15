"use client";

import { useState } from "react";

export type PickOption = { value: string; label: string };
export type PickGroup = { label: string; options: PickOption[] };
export type Pick = { value: string; label: string; count: number };

export const fieldClass =
  "h-11 rounded-md border border-input bg-background px-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:text-sm";

function clampCount(text: string): number {
  const count = Math.floor(Number(text));
  return Number.isFinite(count) ? Math.min(9999, Math.max(1, count)) : 1;
}

/**
 * A count box that can be emptied while typing, so a phone user can clear it
 * and type a new number. An empty or invalid box goes back to the last count
 * when it loses focus; the plan only ever holds a whole number from 1 to 9999.
 */
export function CountInput({ label, count, onCount }: { label: string; count: number; onCount: (count: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      pattern="[0-9]*"
      min={1}
      max={9999}
      aria-label={label}
      className={`${fieldClass} w-20`}
      value={draft ?? count}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setDraft(e.target.value);
        if (e.target.value.trim() !== "") onCount(clampCount(e.target.value));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
