"use client";

import { useRef } from "react";
import { EntityGlyph } from "@/components/plan/unit-glyph";
import { SourceBadge } from "@/components/source-badge";
import type { Patch } from "@/lib/game-data/schema";

/**
 * The faction as a row of cards instead of a dropdown, picked like a radio
 * group: arrow keys move and pick, and "Not picked yet" stays a choice.
 */
export function FactionPicker({
  patch,
  value,
  onChange,
}: {
  patch: Patch;
  value: string | null;
  onChange: (factionId: string | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const options: { id: string | null; name: string }[] = [
    ...patch.factions.map((f) => ({ id: f.id, name: f.name })),
    { id: null, name: "Not picked yet" },
  ];
  const current = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = (current + step + options.length) % options.length;
    onChange(options[next].id);
    ref.current
      ?.querySelectorAll<HTMLElement>('[role="radio"]')
      [next]?.focus();
  };
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="Your faction"
      className="faction-picker"
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => {
        const faction = patch.factions.find((f) => f.id === option.id);
        const checked = index === current;
        return (
          <div
            key={option.id ?? "none"}
            className="faction-card"
            data-faction={option.id ?? undefined}
            data-checked={checked || undefined}
          >
            <button
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              className="faction-card-main"
              onClick={() => onChange(option.id)}
            >
              {option.id ? (
                <EntityGlyph
                  patch={patch}
                  target={{ kind: "faction", id: option.id }}
                  className="size-9"
                />
              ) : null}
              <span className="font-heading font-semibold">{option.name}</span>
            </button>
            {faction ? (
              <SourceBadge source={faction.source} sourceRef={faction.ref} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
