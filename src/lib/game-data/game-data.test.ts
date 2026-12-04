import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getCurrentPatch, getPatch, patchIndex } from "./index";
import { patches } from "./patches";
import { Patch, Rules, SourcedNumber } from "./schema";
import { checkPlanState, emptyPlan } from "./share-state";
import { checkPatchIndex, checkPatchReferences } from "./validate";

const PREVIEW = "preview-2026-12-03";

function clonePreview(): Patch {
  return structuredClone(patches[PREVIEW]);
}

describe("the preview patch", () => {
  it("passes the schema and the reference checks", () => {
    const patch = getCurrentPatch();
    expect(Patch.safeParse(patch).success).toBe(true);
    expect(checkPatchReferences(patch)).toEqual([]);
  });

  it("holds the three factions, four classes, three units and two counters", () => {
    const patch = getCurrentPatch();
    expect(patch.factions.map((f) => f.id)).toEqual(["karui", "ezomyte", "maraketh"]);
    expect(patch.unitClasses).toHaveLength(4);
    expect(patch.units).toHaveLength(3);
    expect(patch.counters).toHaveLength(2);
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
    const loaded = new Map<string, Patch | null>([[PREVIEW, patches[PREVIEW]], ["extra", null]]);
    expect(checkPatchIndex(patchIndex, loaded)).toEqual(['index.json: folder "extra" is not listed']);
  });
});
