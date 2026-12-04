import { entityName } from "@/lib/game-data/format";
import type { Patch } from "@/lib/game-data/schema";
import type { PlanState } from "@/lib/game-data/share-state";
import type { Pick, PickGroup } from "./pick-list";

/** Helpers that turn patch data and a plan into dropdown options and rows. */

type EnemyKind = PlanState["enemy"][number]["kind"];

export const NO_FACTION_LABEL = "No faction yet";

/** True for things a plan of this faction may use: its own, and those tied to no faction. */
export function fitsFaction(item: { factionId: string | null }, factionId: string | null): boolean {
  return item.factionId === null || factionId === null || item.factionId === factionId;
}

/** Units grouped by faction, with the units that have no faction in a group of their own. */
export function armyGroups(patch: Patch, factionId: string | null): PickGroup[] {
  const units = patch.units.filter((unit) => fitsFaction(unit, factionId));
  const groups = patch.factions.map((faction) => ({
    label: faction.name,
    options: units.filter((u) => u.factionId === faction.id).map((u) => ({ value: u.id, label: u.name })),
  }));
  const loose = units.filter((u) => u.factionId === null).map((u) => ({ value: u.id, label: u.name }));
  return [...groups, { label: NO_FACTION_LABEL, options: loose }].filter((g) => g.options.length > 0);
}

export function armyPicks(patch: Patch, army: PlanState["army"]): Pick[] {
  return army.map(({ unitId, count }) => ({
    value: unitId,
    label: entityName(patch, { kind: "unit", id: unitId }),
    count,
  }));
}

const enemyValue = (kind: EnemyKind, id: string) => `${kind}:${id}`;

export function parseEnemyValue(value: string): { kind: EnemyKind; id: string } {
  const [kind, id] = value.split(":");
  return { kind: kind === "unit" ? "unit" : "unitClass", id };
}

export function enemyGroups(patch: Patch): PickGroup[] {
  return [
    {
      label: "Unit classes",
      options: patch.unitClasses.map((c) => ({ value: enemyValue("unitClass", c.id), label: c.name })),
    },
    {
      label: "Units",
      options: patch.units.map((u) => ({ value: enemyValue("unit", u.id), label: u.name })),
    },
  ].filter((group) => group.options.length > 0);
}

export function enemyPicks(patch: Patch, enemy: PlanState["enemy"]): Pick[] {
  return enemy.map(({ kind, id, count }) => ({
    value: enemyValue(kind, id),
    label: entityName(patch, { kind, id }),
    count,
  }));
}

/** The plan's enemy list after adding, recounting or removing one pick. */
export function editEnemy(
  enemy: PlanState["enemy"],
  value: string,
  count: number | null,
): PlanState["enemy"] {
  const target = parseEnemyValue(value);
  const rest = enemy.filter((e) => !(e.kind === target.kind && e.id === target.id));
  if (count === null) return rest;
  const exists = rest.length !== enemy.length;
  return exists
    ? enemy.map((e) => (e.kind === target.kind && e.id === target.id ? { ...e, count } : e))
    : [...enemy, { ...target, count }];
}

/** The plan's army after adding, recounting or removing one unit. */
export function editArmy(army: PlanState["army"], unitId: string, count: number | null): PlanState["army"] {
  if (count === null) return army.filter((a) => a.unitId !== unitId);
  return army.some((a) => a.unitId === unitId)
    ? army.map((a) => (a.unitId === unitId ? { ...a, count } : a))
    : [...army, { unitId, count }];
}
