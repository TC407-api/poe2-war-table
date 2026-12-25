"use client";

import { useId } from "react";
import { ClassIcons, EntityGlyph } from "@/components/plan/unit-glyph";
import { SourceBadge } from "@/components/source-badge";
import { isSelected, useRoom } from "@/components/war-room/room-context";
import type { Patch } from "@/lib/game-data/schema";
import type { Target } from "@/lib/war-room/search";
import { CountInput, type Pick, type PickGroup } from "./pick-list";

type Props = {
  /** Names the whole picker for screen readers, such as "Your army". */
  label: string;
  patch: Patch;
  groups: PickGroup[];
  picks: Pick[];
  /** Turns a pick value into the unit or class it stands for. */
  resolve: (value: string) => Target;
  /** Hide the count boxes where a count means nothing, as on the counter chart. */
  showCounts?: boolean;
  emptyText: string;
  /** Said after the name on a tile's button, such as "to your army". */
  addPhrase: string;
  onAdd: (value: string) => void;
  onCount: (value: string, count: number) => void;
  onRemove: (value: string) => void;
};

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="tile-check size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * Picks by tiles instead of a dropdown: every unit or class is a tile, one
 * click adds it and another takes it away. A picked tile shows a check mark
 * and a count box. Classes are small chips; units are cards with a picture,
 * class icons and the badge saying where the unit's data came from.
 */
export function TilePicker({
  label,
  patch,
  groups,
  picks,
  resolve,
  showCounts = true,
  emptyText,
  addPhrase,
  ...on
}: Props) {
  const { inspect, selected } = useRoom();
  const groupId = useId();
  const counts = new Map(picks.map((pick) => [pick.value, pick.count]));
  return (
    <div className="flex flex-col gap-3" role="group" aria-label={label}>
      <p className="text-sm text-muted-foreground" role="status">
        {picks.length === 0
          ? emptyText
          : `${picks.length} picked: ${picks.map((p) => p.label).join(", ")}.`}
      </p>
      {groups.map((group, index) => {
        const chips = group.options.every(
          (option) => resolve(option.value).kind === "unitClass",
        );
        return (
          <div key={group.label} className="flex flex-col gap-1.5">
            <p
              id={`${groupId}-${index}`}
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              {group.label}
            </p>
            <ul
              className={chips ? "tile-chips" : "tile-grid"}
              aria-labelledby={`${groupId}-${index}`}
            >
              {group.options.map((option) => {
                const target = resolve(option.value);
                const picked = counts.has(option.value);
                const unit =
                  target.kind === "unit"
                    ? patch.units.find((u) => u.id === target.id)
                    : undefined;
                return (
                  <li
                    key={option.value}
                    className={chips ? "tile tile-chip" : "tile"}
                    data-pick={option.value}
                    data-picked={picked || undefined}
                    data-faction={unit?.factionId ?? undefined}
                    data-selected={isSelected(selected, target) || undefined}
                  >
                    <button
                      type="button"
                      className="tile-main"
                      aria-pressed={picked}
                      onClick={() =>
                        picked ? on.onRemove(option.value) : on.onAdd(option.value)
                      }
                    >
                      <EntityGlyph
                        patch={patch}
                        target={target}
                        className={chips ? "size-6" : "size-9"}
                      />
                      <span className="tile-name">
                        {option.label}
                        <span className="sr-only">
                          {picked ? ", picked. Press to remove" : `. Press to add ${addPhrase}`}
                        </span>
                      </span>
                      {picked ? <Check /> : null}
                    </button>
                    {chips ? null : (
                      <div className="tile-foot">
                        {unit ? <ClassIcons patch={patch} classIds={unit.classIds} /> : null}
                        {unit ? <SourceBadge source={unit.source} /> : null}
                        {inspect ? (
                          <button
                            type="button"
                            className="tile-info"
                            onClick={() => inspect(target)}
                          >
                            Details<span className="sr-only"> of {option.label}</span>
                          </button>
                        ) : null}
                      </div>
                    )}
                    {picked && showCounts ? (
                      <CountInput
                        label={`How many ${option.label}`}
                        count={counts.get(option.value) ?? 1}
                        onCount={(count) => on.onCount(option.value, count)}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
