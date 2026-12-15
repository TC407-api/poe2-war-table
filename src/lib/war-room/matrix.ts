import { fitsFaction } from "@/components/plan/plan-options";
import type { Patch, Unit } from "@/lib/game-data/schema";
import type { PlanState } from "@/lib/game-data/share-state";
import { adviseAgainst, type EnemyPick } from "@/lib/planner/counters";

/**
 * The counter advice as a grid: your options down the side, the enemies you
 * picked across the top. It only rearranges what the planner's counter
 * functions already return; a cell with no known counter says so.
 */

export type Cell = "strong" | "weak" | "both" | "none";

export const CELL_WORDS: Record<Cell, string> = {
  strong: "Strong",
  weak: "Weak",
  both: "Mixed",
  none: "No known counter",
};

export type Matrix = {
  /** True when the rows are suggestions, because the army is still empty. */
  suggested: boolean;
  columns: { pick: EnemyPick; name: string }[];
  rows: { unit: Unit; cells: Cell[] }[];
};

/** Rows shown when the army is empty: enough to choose from without a wall of tiles. */
export const SUGGESTION_LIMIT = 8;

/** True when `unit` is among the things the patch says are strong against `pick`. */
function beats(patch: Patch, unit: Unit, pick: EnemyPick): boolean {
  const [advice] = adviseAgainst(patch, [pick]);
  return advice.counters.some((match) =>
    match.units.some((u) => u.id === unit.id),
  );
}

/** The units a pick stands for: the unit itself, or every unit of the class. */
function unitsOf(patch: Patch, pick: EnemyPick): Unit[] {
  return patch.units.filter((u) =>
    pick.kind === "unit" ? u.id === pick.id : u.classIds.includes(pick.id),
  );
}

function cell(patch: Patch, unit: Unit, pick: EnemyPick): Cell {
  const strong = beats(patch, unit, pick);
  const self: EnemyPick = { kind: "unit", id: unit.id };
  // Weak when the pick, or any unit it stands for, is strong against this unit.
  const weak = unitsOf(patch, pick).some((enemy) => beats(patch, enemy, self));
  return strong && weak ? "both" : strong ? "strong" : weak ? "weak" : "none";
}

export function counterMatrix(patch: Patch, plan: PlanState): Matrix {
  const columns = plan.enemy.map((pick) => ({
    pick: { kind: pick.kind, id: pick.id },
    name:
      (pick.kind === "unit" ? patch.units : patch.unitClasses).find(
        (item) => item.id === pick.id,
      )?.name ?? pick.id,
  }));
  const army = patch.units.filter((u) =>
    plan.army.some((a) => a.unitId === u.id),
  );
  const row = (unit: Unit) => ({
    unit,
    cells: columns.map((column) => cell(patch, unit, column.pick)),
  });
  if (army.length > 0)
    return { suggested: false, columns, rows: army.map(row) };
  const rows = patch.units
    .filter((u) => fitsFaction(u, plan.factionId))
    .map(row)
    .filter((r) => r.cells.some((c) => c === "strong" || c === "both"))
    .slice(0, SUGGESTION_LIMIT);
  return { suggested: true, columns, rows };
}
