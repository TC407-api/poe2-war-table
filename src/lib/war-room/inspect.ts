import type {
  EntityRef,
  Patch,
  SourceKind,
  Unit,
} from "@/lib/game-data/schema";
import {
  adviseAgainst,
  findStrengths,
  findWeaknesses,
} from "@/lib/planner/counters";
import type { Target } from "./search";

/**
 * What the inspector shows for a unit, class or faction, read from the plan's
 * own patch. Nothing here is written down: a matchup nobody has recorded is
 * an empty list, which the inspector words as "nothing known yet".
 */
export type Inspection = {
  target: Target;
  name: string;
  kind: "Unit" | "Class" | "Faction";
  source: SourceKind;
  ref?: string;
  /** A unit's faction, when it has one. */
  factionName: string | null;
  /** A unit's classes. */
  classes: { id: string; name: string }[];
  strongAgainst: string[];
  weakAgainst: string[];
  /** The unit itself, for its costs and stats. */
  unit: Unit | null;
  /** A class's or faction's units. */
  units: Unit[];
};

function nameOf(patch: Patch, ref: EntityRef): string {
  const list = {
    unit: patch.units,
    unitClass: patch.unitClasses,
    building: patch.buildings,
    upgrade: patch.upgrades,
    faction: patch.factions,
  }[ref.kind];
  return list.find((item) => item.id === ref.id)?.name ?? ref.id;
}

const unique = (names: string[]) => [...new Set(names)];

export function inspectTarget(patch: Patch, target: Target): Inspection | null {
  if (target.kind === "unit") {
    const unit = patch.units.find((u) => u.id === target.id);
    if (!unit) return null;
    const [strong] = findStrengths(patch, [unit.id]);
    const [weak] = findWeaknesses(patch, [unit.id]);
    return {
      target,
      name: unit.name,
      kind: "Unit",
      source: unit.source,
      ref: unit.ref,
      factionName:
        patch.factions.find((f) => f.id === unit.factionId)?.name ?? null,
      classes: unit.classIds.map((id) => ({
        id,
        name: patch.unitClasses.find((c) => c.id === id)?.name ?? id,
      })),
      strongAgainst: unique((strong?.counters ?? []).map((m) => m.otherName)),
      weakAgainst: unique((weak?.counters ?? []).map((m) => m.otherName)),
      unit,
      units: [],
    };
  }
  if (target.kind === "unitClass") {
    const unitClass = patch.unitClasses.find((c) => c.id === target.id);
    if (!unitClass) return null;
    const [advice] = adviseAgainst(patch, [
      { kind: "unitClass", id: target.id },
    ]);
    return {
      target,
      name: unitClass.name,
      kind: "Class",
      source: unitClass.source,
      ref: unitClass.ref,
      factionName: null,
      classes: [],
      strongAgainst: unique(
        patch.counters
          .filter(
            (c) => c.strong.kind === "unitClass" && c.strong.id === target.id,
          )
          .map((c) => nameOf(patch, c.weak)),
      ),
      weakAgainst: unique((advice?.counters ?? []).map((m) => m.otherName)),
      unit: null,
      units: patch.units.filter((u) => u.classIds.includes(target.id)),
    };
  }
  const faction = patch.factions.find((f) => f.id === target.id);
  if (!faction) return null;
  return {
    target,
    name: faction.name,
    kind: "Faction",
    source: faction.source,
    ref: faction.ref,
    factionName: null,
    classes: [],
    strongAgainst: [],
    weakAgainst: [],
    unit: null,
    units: patch.units.filter((u) => u.factionId === target.id),
  };
}
