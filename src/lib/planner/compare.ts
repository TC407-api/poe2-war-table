import type {
  Building,
  Faction,
  Patch,
  Unit,
  UnitClass,
  Upgrade,
} from "@/lib/game-data/schema";
import { findStrengths, findWeaknesses, type CounterMatch } from "./counters";

/**
 * The facts for the faction compare page, one column per faction, read
 * straight from the patch. Nothing is ranked and nothing is guessed: a
 * faction the data says nothing about comes back with empty lists.
 */

export type FactionColumn = {
  faction: Faction;
  /** Units tied to this faction. */
  units: Unit[];
  /** The classes those units belong to, each once, in patch order. */
  classes: UnitClass[];
  /** What those units are strong against, each counter once. */
  strongAgainst: CounterMatch[];
  /** What those units are weak against, each counter once. */
  weakAgainst: CounterMatch[];
  /** Buildings this faction can build: its own and the shared ones. */
  buildings: Building[];
  /** Upgrades this faction can take: its own and the shared ones. */
  upgrades: Upgrade[];
};

function uniqueCounters(matches: CounterMatch[]): CounterMatch[] {
  const seen = new Set<string>();
  return matches.filter((match) => {
    if (seen.has(match.counter.id)) return false;
    seen.add(match.counter.id);
    return true;
  });
}

function forFaction<T extends { factionId: string | null }>(
  items: T[],
  factionId: string,
): T[] {
  return items.filter(
    (item) => item.factionId === null || item.factionId === factionId,
  );
}

export function compareFactions(patch: Patch): FactionColumn[] {
  return patch.factions.map((faction) => {
    const units = patch.units.filter((unit) => unit.factionId === faction.id);
    const unitIds = units.map((unit) => unit.id);
    const classIds = new Set(units.flatMap((unit) => unit.classIds));
    return {
      faction,
      units,
      classes: patch.unitClasses.filter((unitClass) =>
        classIds.has(unitClass.id),
      ),
      strongAgainst: uniqueCounters(
        findStrengths(patch, unitIds).flatMap((m) => m.counters),
      ),
      weakAgainst: uniqueCounters(
        findWeaknesses(patch, unitIds).flatMap((m) => m.counters),
      ),
      buildings: forFaction(patch.buildings, faction.id),
      upgrades: forFaction(patch.upgrades, faction.id),
    };
  });
}
