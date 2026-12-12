import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fixturePatch, getFixturePatch } from "@/lib/planner/__fixtures__/patches";
import { entityName, formatSourced, formatValue } from "./format";
import { getCurrentPatch, getPatch, patchIndex } from "./index";
import { patches } from "./patches";
import { describeIssues, Patch, Rules, SourcedNumber } from "./schema";
import { checkPlanState, emptyPlan } from "./share-state";
import { checkPatchIndex, checkPatchReferences } from "./validate";

const PREVIEW = "preview-2026-12-03";

function clonePreview(): Patch {
  return structuredClone(patches[PREVIEW]);
}

describe("the preview patch", () => {
  it("passes the schema and the reference checks", () => {
    const patch = patches[PREVIEW];
    expect(Patch.safeParse(patch).success).toBe(true);
    expect(checkPatchReferences(patch)).toEqual([]);
  });

  it("holds the three factions, four classes, three units and two counters", () => {
    const patch = patches[PREVIEW];
    expect(patch.factions.map((f) => f.id)).toEqual(["karui", "ezomyte", "maraketh"]);
    expect(patch.unitClasses).toHaveLength(4);
    expect(patch.units).toHaveLength(3);
    expect(patch.counters).toHaveLength(2);
  });

  it("stays in the registry as a preview after launch, so old shared plans still open", () => {
    expect(getPatch(PREVIEW)?.patch.stage).toBe("preview");
  });
});

describe("the launch patch", () => {
  const patch = getCurrentPatch();
  const POE2DB = "https://poe2db.tw/Conquerors_of_Wraeclast_league";

  it("is the current patch, live, and passes the schema and the reference checks", () => {
    expect(patch.patch.id).toBe("v1-0-0");
    expect(patch.patch.stage).toBe("live");
    expect(Patch.safeParse(patch).success).toBe(true);
    expect(checkPatchReferences(patch)).toEqual([]);
  });

  it("holds only faction troops and buildings, each datamined with the poe2db link", () => {
    const factionIds = patch.factions.map((f) => f.id);
    expect(patch.units.length).toBeGreaterThan(0);
    expect(patch.buildings.length).toBeGreaterThan(0);
    for (const entity of [...patch.units, ...patch.buildings]) {
      expect(factionIds).toContain(entity.factionId);
      expect(entity.source).toBe("datamined");
      expect(entity.ref).toBe(POE2DB);
    }
  });

  it("keeps the patch-note rules labeled as preview, never datamined", () => {
    expect(patch.rules).toEqual(patches[PREVIEW].rules);
    expect(patch.rules.castleCount.source).toBe("preview");
  });
});

describe("the schema", () => {
  it("rejects a number without a source", () => {
    expect(SourcedNumber.safeParse(100).success).toBe(false);
    expect(SourcedNumber.safeParse({ value: 100 }).success).toBe(false);
    expect(SourcedNumber.safeParse({ value: 100, source: "preview" }).success).toBe(true);
  });

  it("rejects a bare number inside a file", () => {
    const rules = { ...clonePreview().rules, castleCount: 100 };
    expect(Rules.safeParse(rules).success).toBe(false);
  });

  it("accepts only https links", () => {
    const withRef = (ref: string) => SourcedNumber.safeParse({ value: 1, source: "preview", ref });
    expect(withRef("https://example.com/page").success).toBe(true);
    expect(withRef("http://example.com/page").success).toBe(false);
    expect(withRef("javascript:alert(1)").success).toBe(false);
  });

  it("rejects a source kind it does not know", () => {
    expect(SourcedNumber.safeParse({ value: 1, source: "rumour" }).success).toBe(false);
  });

  it("formats schema issues with and without field paths", () => {
    const rootError = SourcedNumber.safeParse(100);
    expect(rootError.success).toBe(false);
    if (!rootError.success) {
      const lines = describeIssues("rules.json", rootError.error);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/^rules\.json: /);
      expect(lines[0]).not.toContain("value:");
    }

    const nestedError = SourcedNumber.safeParse({ value: "nope", source: "preview" });
    expect(nestedError.success).toBe(false);
    if (!nestedError.success) {
      const lines = describeIssues("rules.json", nestedError.error);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/^rules\.json: value: /);
    }
  });
});

describe("formatting helpers", () => {
  it("formats null, booleans, arrays, numbers, and strings", () => {
    expect(formatValue(null)).toBe("unknown");
    expect(formatValue(true)).toBe("yes");
    expect(formatValue(false)).toBe("no");
    expect(formatValue(["gold", "wood"])).toBe("gold, wood");
    expect(formatValue([])).toBe("none");
    expect(formatValue(42)).toBe("42");
    expect(formatValue("siege")).toBe("siege");
  });

  it("formats sourced values with their source label", () => {
    expect(formatSourced({ value: 100, source: "preview" })).toBe("100 (preview)");
    expect(formatSourced({ value: null, source: "datamined" })).toBe("unknown (datamined)");
  });

  it("resolves entity names and falls back to the id when missing", () => {
    const patch = getCurrentPatch();
    expect(entityName(patch, { kind: "faction", id: "karui" })).toBe(
      patch.factions.find((f) => f.id === "karui")?.name,
    );
    expect(entityName(patch, { kind: "unit", id: "missing-unit" })).toBe("missing-unit");
  });
});

describe("the reference checks", () => {
  it("catches a unit pointing at a faction that does not exist", () => {
    const patch = clonePreview();
    patch.units[0].factionId = "templar";
    expect(checkPatchReferences(patch)).toEqual([
      'units.json: siege-engine.factionId: unknown faction "templar"',
    ]);
  });

  it("catches a counter pointing at a class that does not exist", () => {
    const patch = clonePreview();
    patch.counters[0].weak = { kind: "unitClass", id: "ghost" };
    expect(checkPatchReferences(patch)).toEqual([
      'counters.json: knight-beats-undead.weak: unknown unitClass "ghost"',
    ]);
  });

  it("catches a cost in a resource that does not exist", () => {
    const patch = clonePreview();
    const amount = { value: 5, source: "preview" as const };
    patch.units[0].recruitCost = [{ resourceId: "mana", amount }];
    expect(checkPatchReferences(patch)).toHaveLength(1);
  });

  it("catches a repeated id", () => {
    const patch = clonePreview();
    patch.units.push(patch.units[0]);
    expect(checkPatchReferences(patch)).toEqual(['units.json: duplicate id "siege-engine"']);
  });

  it("catches bad building levels, requirements, factionSwitch costs, and campaign battle units", () => {
    const patch = structuredClone(fixturePatch);
    const amount = { value: 5, source: "preview" as const };
    patch.units[0].producedBy = ["no-building"];
    patch.buildings[0].levels.push(structuredClone(patch.buildings[0].levels[0]));
    patch.buildings[0].levels[0].produces.push({ unitId: "missing-unit", amount });
    patch.buildings[0].levels[0].requires.push({ buildingId: "crypt", level: 9 });
    patch.upgrades[0].requires.push({ buildingId: "missing-bldg", level: 1 });
    patch.rules.factionSwitch.cost.value = [{ resourceId: "mana", amount }];
    patch.campaignBattles.push({
      id: "battle-1",
      name: "Battle 1",
      act: 1,
      enemyUnitIds: ["paladin", "ghost-unit"],
      source: "preview",
    });

    expect(checkPatchReferences(patch)).toEqual([
      'units.json: paladin.producedBy: unknown building "no-building"',
      "buildings.json: barracks.levels: a level number is repeated",
      'buildings.json: barracks.levels[1].produces: unknown unit "missing-unit"',
      'buildings.json: barracks.levels[1].requires: "crypt" has no level 9',
      'upgrades.json: sharp-swords.requires: unknown building "missing-bldg"',
      'rules.json: factionSwitch.cost: unknown resource "mana"',
      'campaign-battles.json: battle-1.enemyUnitIds: unknown unit "ghost-unit"',
    ]);
  });
});

describe("PlanState", () => {
  const good = { ...emptyPlan(PREVIEW), army: [{ unitId: "war-elephant", count: 2 }] };

  it("accepts a plan whose ids all exist in its patch", () => {
    const plan = {
      ...good,
      factionId: "karui",
      enemy: [{ kind: "unitClass", id: "undead", count: 1 }],
    };
    expect(checkPlanState(plan, getPatch).ok).toBe(true);
  });

  it("rejects an unknown patch", () => {
    const result = checkPlanState({ ...good, patch: "no-such-patch" }, getPatch);
    expect(result).toEqual({ ok: false, problems: ['unknown patch "no-such-patch"'] });
  });

  it("rejects an unknown unit", () => {
    const result = checkPlanState({ ...good, army: [{ unitId: "dragon", count: 1 }] }, getPatch);
    expect(result).toEqual({ ok: false, problems: ['unknown unit "dragon"'] });
  });

  it("rejects a wrong version", () => {
    expect(checkPlanState({ ...good, v: 2 }, getPatch).ok).toBe(false);
  });

  it("does not treat object keys like constructor as patches", () => {
    expect(checkPlanState({ ...good, patch: "constructor" }, getPatch).ok).toBe(false);
  });

  it("rejects a stronghold building level that does not exist", () => {
    const plan = {
      ...emptyPlan(fixturePatch.patch.id),
      stronghold: [{ buildingId: "barracks", level: 99 }],
      upgrades: ["missing-upgrade"],
    };
    expect(checkPlanState(plan, getFixturePatch)).toEqual({
      ok: false,
      problems: ['unknown upgrade "missing-upgrade"', 'building "barracks" has no level 99'],
    });
  });
});

describe("the registry", () => {
  const dir = join(process.cwd(), "data", "patches");
  const folders = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  it("matches the folders on disk", () => {
    expect(Object.keys(patches).sort()).toEqual([...folders].sort());
  });

  it("matches index.json, and the current patch exists", () => {
    const loaded = new Map(folders.map((name) => [name, patches[name] ?? null]));
    expect(checkPatchIndex(patchIndex, loaded)).toEqual([]);
    expect(getPatch(patchIndex.current)).toBeDefined();
  });

  it("reports a folder that index.json does not list", () => {
    const loaded = new Map<string, Patch | null>([...Object.entries(patches), ["extra", null]]);
    expect(checkPatchIndex(patchIndex, loaded)).toEqual(['index.json: folder "extra" is not listed']);
  });

  it("reports mismatched folder ids, missing folders, and an unlisted current patch", () => {
    const index = {
      current: "unlisted",
      patches: [
        { id: PREVIEW, label: "Preview", gameVersion: null, createdAt: "2026-12-03" },
        { id: "missing-folder", label: "Missing", gameVersion: null, createdAt: "2026-12-04" },
      ],
    };
    const wrongIdPatch = clonePreview();
    wrongIdPatch.patch.id = "other-id";
    const loaded = new Map<string, Patch | null>([[PREVIEW, wrongIdPatch]]);
    expect(checkPatchIndex(index, loaded)).toEqual([
      `${PREVIEW}/patch.json: id "other-id" does not match its folder`,
      'index.json: patch "missing-folder" has no folder',
      'index.json: current patch "unlisted" is not listed',
    ]);
  });

  it("throws when getCurrentPatch cannot find patchIndex.current", () => {
    const original = patchIndex.current;
    patchIndex.current = "missing-patch";
    try {
      expect(() => getCurrentPatch()).toThrow('Current patch "missing-patch" is not in the registry');
    } finally {
      patchIndex.current = original;
    }
  });
});
