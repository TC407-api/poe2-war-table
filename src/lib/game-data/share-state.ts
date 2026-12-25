import { z } from "zod";
import { Id, type Patch } from "./schema";
import { collectIds } from "./validate";

/**
 * The state of a shared plan. Every plan pins its patch, so a hotfix never
 * breaks an old link. Turning a plan into a URL lives in the planner code.
 */

const Count = z.int().min(1).max(9999);

export const PlanStateV1 = z.strictObject({
  v: z.literal(1),
  patch: Id,
  /** Null until a faction is picked. */
  factionId: Id.nullable(),
  army: z.array(z.strictObject({ unitId: Id, count: Count })),
  /** The enemy can be a unit class: preview data only has counters between classes. */
  enemy: z.array(
    z.strictObject({ kind: z.enum(["unit", "unitClass"]), id: Id, count: Count }),
  ),
  stronghold: z.array(z.strictObject({ buildingId: Id, level: z.int().positive() })),
  upgrades: z.array(Id),
});

export const PlanState = PlanStateV1;
export type PlanState = z.infer<typeof PlanState>;

export type PatchLookup = (patchId: string) => Patch | undefined;

export type PlanCheck =
  | { ok: true; plan: PlanState; patch: Patch }
  | { ok: false; problems: string[] };

export function emptyPlan(patchId: string): PlanState {
  return { v: 1, patch: patchId, factionId: null, army: [], enemy: [], stronghold: [], upgrades: [] };
}

/** Changing sides keeps neutral choices and the opposing army. */
export function selectFaction(patch: Patch, plan: PlanState, factionId: string | null): PlanState {
  if (factionId === null) return { ...plan, factionId };
  const allowed = (items: { id: string; factionId: string | null }[]) =>
    new Set(items.filter((item) => item.factionId === null || item.factionId === factionId).map((item) => item.id));
  const units = allowed(patch.units);
  const buildings = allowed(patch.buildings);
  const upgrades = allowed(patch.upgrades);
  return {
    ...plan, factionId,
    army: plan.army.filter((entry) => units.has(entry.unitId)),
    stronghold: plan.stronghold.filter((entry) => buildings.has(entry.buildingId)),
    upgrades: plan.upgrades.filter((id) => upgrades.has(id)),
  };
}

function findUnknownIds(plan: PlanState, patch: Patch): string[] {
  const ids = collectIds(patch);
  const problems: string[] = [];
  const need = (kind: keyof typeof ids, id: string) => {
    if (!ids[kind].has(id)) problems.push(`unknown ${kind} "${id}"`);
  };
  if (plan.factionId !== null) need("faction", plan.factionId);
  for (const { unitId } of plan.army) need("unit", unitId);
  for (const { kind, id } of plan.enemy) need(kind, id);
  for (const id of plan.upgrades) need("upgrade", id);
  for (const { buildingId, level } of plan.stronghold) {
    need("building", buildingId);
    const building = patch.buildings.find((b) => b.id === buildingId);
    if (building && !building.levels.some((l) => l.level === level)) {
      problems.push(`building "${buildingId}" has no level ${level}`);
    }
  }
  return problems;
}

/** The app lists each thing once. A repeat in a link would count its cost twice. */
function findRepeats(plan: PlanState): string[] {
  const lists = {
    army: plan.army.map((entry) => entry.unitId),
    enemy: plan.enemy.map((entry) => `${entry.kind}:${entry.id}`),
    stronghold: plan.stronghold.map((entry) => entry.buildingId),
    upgrades: plan.upgrades,
  };
  return Object.entries(lists)
    .filter(([, keys]) => new Set(keys).size !== keys.length)
    .map(([name]) => `${name} lists the same thing twice`);
}

/**
 * Checks an untrusted value: it must be a PlanState of a known version, its
 * patch must exist, every id in it must exist in that patch, and nothing may
 * be listed twice.
 */
export function checkPlanState(input: unknown, getPatch: PatchLookup): PlanCheck {
  const parsed = PlanState.safeParse(input);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }
  const plan = parsed.data;
  const patch = getPatch(plan.patch);
  if (!patch) return { ok: false, problems: [`unknown patch "${plan.patch}"`] };
  const problems = [...findUnknownIds(plan, patch), ...findRepeats(plan)];
  if (!problems.length) {
    const compatible = selectFaction(patch, plan, plan.factionId);
    if (compatible.army.length !== plan.army.length || compatible.stronghold.length !== plan.stronghold.length
      || compatible.upgrades.length !== plan.upgrades.length) {
      problems.push("plan contains choices unavailable to its faction");
    }
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, plan, patch };
}
