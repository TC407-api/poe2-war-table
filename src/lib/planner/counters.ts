import { entityName } from "@/lib/game-data/format";
import type { Counter, EntityRef, Patch, Unit } from "@/lib/game-data/schema";

/**
 * Counter advice, read straight from the patch data. A counter between
 * classes covers every unit in those classes; a counter between units covers
 * just those units. When the data holds no counter, these return nothing:
 * a counter is never guessed.
 */

export type EnemyPick = { kind: "unit" | "unitClass"; id: string };

export type CounterMatch = {
  /** Carries the counter's source label, link and note. */
  counter: Counter;
  /** The class or unit on the other side of the counter. */
  other: EntityRef;
  otherName: string;
  /** The units that `other` stands for: a class's members, or the unit itself. */
  units: Unit[];
};

export type Advice = { pick: EnemyPick; name: string; counters: CounterMatch[] };

export type UnitMatchups = { unit: Unit; counters: CounterMatch[] };

/** A unit is matched by a counter on the unit itself or on any of its classes. */
function refsFor(patch: Patch, pick: EnemyPick): EntityRef[] {
  if (pick.kind === "unitClass") return [pick];
  const unit = patch.units.find((u) => u.id === pick.id);
  if (!unit) return [];
  return [pick, ...unit.classIds.map((id) => ({ kind: "unitClass" as const, id }))];
}

function unitsFor(patch: Patch, ref: EntityRef): Unit[] {
  if (ref.kind === "unit") return patch.units.filter((u) => u.id === ref.id);
  if (ref.kind === "unitClass") return patch.units.filter((u) => u.classIds.includes(ref.id));
  return [];
}

function sameRef(a: EntityRef, b: EntityRef): boolean {
  return a.kind === b.kind && a.id === b.id;
}

/** Counters where `side` of the counter is one of `refs`; reports the other side. */
function matchCounters(patch: Patch, refs: EntityRef[], side: "strong" | "weak"): CounterMatch[] {
  const otherSide = side === "strong" ? "weak" : "strong";
  return patch.counters
    .filter((counter) => refs.some((ref) => sameRef(ref, counter[side])))
    .map((counter) => ({
      counter,
      other: counter[otherSide],
      otherName: entityName(patch, counter[otherSide]),
      units: unitsFor(patch, counter[otherSide]),
    }));
}

/** For each enemy pick, the classes and units that are strong against it. */
export function adviseAgainst(patch: Patch, picks: EnemyPick[]): Advice[] {
  return picks.map((pick) => ({
    pick,
    name: entityName(patch, pick),
    counters: matchCounters(patch, refsFor(patch, pick), "weak"),
  }));
}

function matchupsFor(patch: Patch, unitIds: string[], side: "strong" | "weak"): UnitMatchups[] {
  return patch.units
    .filter((unit) => unitIds.includes(unit.id))
    .map((unit) => ({
      unit,
      counters: matchCounters(patch, refsFor(patch, { kind: "unit", id: unit.id }), side),
    }));
}

/** For each of these units, what it is weak against. */
export function findWeaknesses(patch: Patch, unitIds: string[]): UnitMatchups[] {
  return matchupsFor(patch, unitIds, "weak");
}

/** For each of these units, what it is strong against. */
export function findStrengths(patch: Patch, unitIds: string[]): UnitMatchups[] {
  return matchupsFor(patch, unitIds, "strong");
}
