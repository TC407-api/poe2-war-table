import type { Cost, EntityRef, Patch, PatchIndex } from "./schema";

/**
 * Reference checks that the schema alone cannot make: ids are unique within
 * their file, and every reference points at something in the same patch.
 * Each function returns one clear line per problem, and an empty list when
 * everything is fine.
 */

type RefKind = EntityRef["kind"] | "resource";

type PatchIds = Record<RefKind, Set<string>>;

export function collectIds(patch: Patch): PatchIds {
  const ids = (list: { id: string }[]) => new Set(list.map((item) => item.id));
  return {
    unit: ids(patch.units),
    unitClass: ids(patch.unitClasses),
    building: ids(patch.buildings),
    upgrade: ids(patch.upgrades),
    faction: ids(patch.factions),
    resource: ids(patch.resources),
  };
}

function findDuplicateIds(file: string, list: { id: string }[]): string[] {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const { id } of list) {
    if (seen.has(id)) problems.push(`${file}: duplicate id "${id}"`);
    seen.add(id);
  }
  return problems;
}

function checkUniqueIds(patch: Patch): string[] {
  return [
    ...findDuplicateIds("resources.json", patch.resources),
    ...findDuplicateIds("factions.json", patch.factions),
    ...findDuplicateIds("unit-classes.json", patch.unitClasses),
    ...findDuplicateIds("units.json", patch.units),
    ...findDuplicateIds("counters.json", patch.counters),
    ...findDuplicateIds("buildings.json", patch.buildings),
    ...findDuplicateIds("upgrades.json", patch.upgrades),
    ...findDuplicateIds("castles.json", patch.castles),
    ...findDuplicateIds("campaign-battles.json", patch.campaignBattles),
    ...findDuplicateIds("commanders.json", patch.commanders),
  ];
}

/** Collects problems for one file, so each check is a single call. */
class RefChecker {
  readonly problems: string[] = [];

  constructor(private readonly ids: PatchIds) {}

  ref(where: string, kind: RefKind, id: string | null): void {
    if (id !== null && !this.ids[kind].has(id)) {
      this.problems.push(`${where}: unknown ${kind} "${id}"`);
    }
  }

  costs(where: string, costs: Cost[]): void {
    for (const cost of costs) this.ref(where, "resource", cost.resourceId);
  }
}

function checkUnits(patch: Patch, check: RefChecker): void {
  for (const unit of patch.units) {
    const where = `units.json: ${unit.id}`;
    check.ref(`${where}.factionId`, "faction", unit.factionId);
    for (const classId of unit.classIds) check.ref(`${where}.classIds`, "unitClass", classId);
    for (const id of unit.producedBy) check.ref(`${where}.producedBy`, "building", id);
    check.costs(`${where}.recruitCost`, unit.recruitCost);
    check.costs(`${where}.fightCost`, unit.fightCost);
  }
}

function checkRequirements(
  patch: Patch,
  check: RefChecker,
  where: string,
  requires: { buildingId: string; level: number }[],
): void {
  for (const { buildingId, level } of requires) {
    check.ref(`${where}.requires`, "building", buildingId);
    const building = patch.buildings.find((b) => b.id === buildingId);
    if (building && !building.levels.some((l) => l.level === level)) {
      check.problems.push(`${where}.requires: "${buildingId}" has no level ${level}`);
    }
  }
}

function checkBuildings(patch: Patch, check: RefChecker): void {
  for (const building of patch.buildings) {
    const where = `buildings.json: ${building.id}`;
    check.ref(`${where}.factionId`, "faction", building.factionId);
    const levels = building.levels.map((l) => l.level);
    if (new Set(levels).size !== levels.length) {
      check.problems.push(`${where}.levels: a level number is repeated`);
    }
    for (const level of building.levels) {
      const at = `${where}.levels[${level.level}]`;
      check.costs(`${at}.cost`, level.cost);
      for (const made of level.produces) check.ref(`${at}.produces`, "unit", made.unitId);
      checkRequirements(patch, check, at, level.requires);
    }
  }
}

function checkUpgrades(patch: Patch, check: RefChecker): void {
  for (const upgrade of patch.upgrades) {
    const where = `upgrades.json: ${upgrade.id}`;
    check.ref(`${where}.factionId`, "faction", upgrade.factionId);
    check.ref(`${where}.appliesTo`, upgrade.appliesTo.kind, upgrade.appliesTo.id);
    check.costs(`${where}.cost`, upgrade.cost);
    checkRequirements(patch, check, where, upgrade.requires);
  }
}

function checkOtherFiles(patch: Patch, check: RefChecker): void {
  check.costs("rules.json: factionSwitch.cost", patch.rules.factionSwitch.cost.value ?? []);
  for (const counter of patch.counters) {
    const where = `counters.json: ${counter.id}`;
    check.ref(`${where}.strong`, counter.strong.kind, counter.strong.id);
    check.ref(`${where}.weak`, counter.weak.kind, counter.weak.id);
  }
  for (const battle of patch.campaignBattles) {
    for (const unitId of battle.enemyUnitIds) {
      check.ref(`campaign-battles.json: ${battle.id}.enemyUnitIds`, "unit", unitId);
    }
  }
}

export function checkPatchReferences(patch: Patch): string[] {
  const check = new RefChecker(collectIds(patch));
  checkUnits(patch, check);
  checkBuildings(patch, check);
  checkUpgrades(patch, check);
  checkOtherFiles(patch, check);
  return [...checkUniqueIds(patch), ...check.problems];
}

/**
 * Checks index.json against the patch folders: every folder is listed, every
 * listed patch has a folder, `current` exists, and each folder's patch.json
 * carries the folder's own id.
 */
export function checkPatchIndex(index: PatchIndex, folders: Map<string, Patch | null>): string[] {
  const problems: string[] = [];
  const listed = new Set(index.patches.map((p) => p.id));
  problems.push(...findDuplicateIds("index.json", index.patches));
  for (const [folder, patch] of folders) {
    if (!listed.has(folder)) problems.push(`index.json: folder "${folder}" is not listed`);
    if (patch && patch.patch.id !== folder) {
      problems.push(`${folder}/patch.json: id "${patch.patch.id}" does not match its folder`);
    }
  }
  for (const id of listed) {
    if (!folders.has(id)) problems.push(`index.json: patch "${id}" has no folder`);
  }
  if (!listed.has(index.current)) {
    problems.push(`index.json: current patch "${index.current}" is not listed`);
  }
  return problems;
}
