import type { EntityRef, Patch, Sourced } from "./schema";

export type Showable = number | string | boolean | string[];

/** Turns a value into text. Null is shown as "unknown". */
export function formatValue(value: Showable | null): string {
  if (value === null) return "unknown";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) return value.length > 0 ? value.join(", ") : "none";
  return String(value);
}

/** A value with its source label as plain text, like "100 (preview)". */
export function formatSourced(sourced: Sourced<Showable>): string {
  return `${formatValue(sourced.value)} (${sourced.source})`;
}

const LISTS = {
  unit: "units",
  unitClass: "unitClasses",
  building: "buildings",
  upgrade: "upgrades",
  faction: "factions",
} as const satisfies Record<EntityRef["kind"], keyof Patch>;

/** The name of the entity a reference points at, or its id when it is missing. */
export function entityName(patch: Patch, ref: EntityRef): string {
  const list: { id: string; name: string }[] = patch[LISTS[ref.kind]];
  return list.find((item) => item.id === ref.id)?.name ?? ref.id;
}
