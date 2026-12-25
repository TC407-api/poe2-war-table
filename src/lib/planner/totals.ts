import type { Building, Cost, Patch } from "@/lib/game-data/schema";
import type { PlanState } from "@/lib/game-data/share-state";

/**
 * Totals for a plan. Known amounts are added up. A null amount, or an empty
 * cost list (which means "not known yet", never "free"), marks the total as
 * incomplete, so the UI can say "at least 400 Gold, some costs unknown".
 */

export type ResourceTotal = { resourceId: string; name: string; known: number };

export type CostTotal = {
  resources: ResourceTotal[];
  /** True when any cost that belongs in this total is not known. */
  hasUnknown: boolean;
};

export type TroopTotal = { unitId: string; name: string; known: number; hasUnknown: boolean };

function emptyTotal(patch: Patch): CostTotal {
  return {
    resources: patch.resources.map((r) => ({ resourceId: r.id, name: r.name, known: 0 })),
    hasUnknown: false,
  };
}

/** Adds `times` copies of a cost list to a total. */
function addCosts(total: CostTotal, costs: Cost[], times: number): void {
  if (costs.length === 0) total.hasUnknown = true;
  for (const cost of costs) {
    const line = total.resources.find((r) => r.resourceId === cost.resourceId);
    if (cost.amount.value === null || !line) total.hasUnknown = true;
    else line.known += cost.amount.value * times;
  }
}

/** What the army costs to recruit, and what it costs to send into a fight. */
export function totalArmyCosts(
  patch: Patch,
  army: PlanState["army"],
): { recruit: CostTotal; fight: CostTotal } {
  const recruit = emptyTotal(patch);
  const fight = emptyTotal(patch);
  for (const { unitId, count } of army) {
    const unit = patch.units.find((u) => u.id === unitId);
    addCosts(recruit, unit?.recruitCost ?? [], count);
    addCosts(fight, unit?.fightCost ?? [], count);
  }
  return { recruit, fight };
}

/**
 * What the stronghold costs. A level's cost is that level alone, so a
 * building at level 3 costs levels 1 to 3 added up.
 */
export function totalStrongholdCosts(
  patch: Patch,
  plan: Pick<PlanState, "stronghold" | "upgrades">,
): CostTotal {
  const total = emptyTotal(patch);
  for (const { buildingId, level } of plan.stronghold) {
    const building = patch.buildings.find((b) => b.id === buildingId);
    const levels = building?.levels.filter((l) => l.level <= level) ?? [];
    if (levels.length === 0) total.hasUnknown = true;
    for (const built of levels) addCosts(total, built.cost, 1);
  }
  for (const upgradeId of plan.upgrades) {
    addCosts(total, patch.upgrades.find((u) => u.id === upgradeId)?.cost ?? [], 1);
  }
  return total;
}

/**
 * The troops a building makes at a level. A level lists only the troops it
 * unlocks or changes, so each troop is read from the highest level, up to the
 * chosen one, that lists it.
 */
function producedAt(building: Building | undefined, level: number): Building["levels"][number]["produces"] {
  if (!building?.levels.some((l) => l.level === level)) return [];
  const byUnit = new Map<string, Building["levels"][number]["produces"][number]>();
  const reached = building.levels.filter((l) => l.level <= level).sort((a, b) => a.level - b.level);
  for (const made of reached.flatMap((l) => l.produces)) byUnit.set(made.unitId, made);
  return [...byUnit.values()];
}

/** The troops the buildings produce at their chosen levels. */
export function totalTroopsProduced(patch: Patch, stronghold: PlanState["stronghold"]): TroopTotal[] {
  const totals = new Map<string, TroopTotal>();
  for (const { buildingId, level } of stronghold) {
    const building = patch.buildings.find((b) => b.id === buildingId);
    for (const { unitId, amount } of producedAt(building, level)) {
      const name = patch.units.find((u) => u.id === unitId)?.name ?? unitId;
      const line = totals.get(unitId) ?? { unitId, name, known: 0, hasUnknown: false };
      if (amount.value === null) line.hasUnknown = true;
      else line.known += amount.value;
      totals.set(unitId, line);
    }
  }
  return [...totals.values()];
}

/** "400 Gold, 50 Supplies", "at least 400 Gold, some costs unknown" or "unknown". */
export function formatCostTotal(total: CostTotal): string {
  const known = total.resources.filter((r) => r.known > 0).map((r) => `${r.known} ${r.name}`);
  if (!total.hasUnknown) return known.length > 0 ? known.join(", ") : "nothing";
  if (known.length === 0) return "unknown";
  return `at least ${known.join(", ")}, some costs unknown`;
}

/** "5 Paladin", "at least 5 Paladin, some amounts unknown" or "unknown". */
export function formatTroopTotal(troop: TroopTotal): string {
  if (!troop.hasUnknown) return `${troop.known} ${troop.name}`;
  if (troop.known === 0) return `${troop.name}: unknown`;
  return `at least ${troop.known} ${troop.name}, some amounts unknown`;
}
