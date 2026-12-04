import { describe, expect, it } from "vitest";
import { getCurrentPatch, getPatch } from "@/lib/game-data";
import { emptyPlan, type PlanState } from "@/lib/game-data/share-state";
import { checkPatchReferences } from "@/lib/game-data/validate";
import { fixturePatch, getFixturePatch, olderFixturePatch } from "./__fixtures__/patches";
import { adviseAgainst, findStrengths, findWeaknesses } from "./counters";
import { decodePlan, encodePlan } from "./share-url";
import {
  formatCostTotal,
  formatTroopTotal,
  totalArmyCosts,
  totalStrongholdCosts,
  totalTroopsProduced,
} from "./totals";

const preview = getCurrentPatch();
const names = (advice: ReturnType<typeof adviseAgainst>) =>
  advice.map((a) => a.counters.map((c) => c.otherName));

describe("the fixture patches", () => {
  it("pass the reference checks", () => {
    expect(checkPatchReferences(fixturePatch)).toEqual([]);
  });
});

describe("counters", () => {
  it("returns Knight against Undead and Shield against Archer on the preview patch", () => {
    const advice = adviseAgainst(preview, [
      { kind: "unitClass", id: "undead" },
      { kind: "unitClass", id: "archer" },
    ]);
    expect(names(advice)).toEqual([["Knight"], ["Shield"]]);
    expect(advice[0].counters[0].counter.source).toBe("preview");
    expect(advice[1].counters[0].counter.source).toBe("preview");
  });

  it("returns no counter for a class nothing is strong against", () => {
    expect(names(adviseAgainst(preview, [{ kind: "unitClass", id: "knight" }]))).toEqual([[]]);
  });

  it("returns no counter for a unit with no classes", () => {
    const advice = adviseAgainst(preview, [{ kind: "unit", id: "war-elephant" }]);
    expect(advice[0].name).toBe("War elephant");
    expect(advice[0].counters).toEqual([]);
  });

  it("returns the units in the Knight class against Undead", () => {
    const [advice] = adviseAgainst(fixturePatch, [{ kind: "unitClass", id: "undead" }]);
    expect(advice.counters[0].otherName).toBe("Knight");
    expect(advice.counters[0].units.map((u) => u.id)).toEqual(["paladin"]);
    expect(advice.counters[0].counter.note).toBe("class counter");
  });

  it("applies a class counter to an enemy unit in that class", () => {
    const [advice] = adviseAgainst(fixturePatch, [{ kind: "unit", id: "skeleton" }]);
    expect(advice.counters.map((c) => c.otherName)).toEqual(["Knight"]);
  });

  it("keeps a counter between units to just those units", () => {
    const [ghoul] = adviseAgainst(fixturePatch, [{ kind: "unit", id: "ghoul" }]);
    expect(ghoul.counters.map((c) => c.otherName)).toEqual(["Paladin"]);
    expect(ghoul.counters[0].units.map((u) => u.id)).toEqual(["paladin"]);
  });

  it("lists what each army unit is weak and strong against", () => {
    const weak = findWeaknesses(fixturePatch, ["skeleton", "paladin"]);
    expect(weak.map((w) => [w.unit.id, w.counters.map((c) => c.otherName)])).toEqual([
      ["paladin", []],
      ["skeleton", ["Knight"]],
    ]);
    const [strong] = findStrengths(fixturePatch, ["paladin"]);
    expect(strong.counters.map((c) => c.otherName)).toEqual(["Undead", "Ghoul"]);
  });
});

describe("totals", () => {
  it("adds up known amounts", () => {
    const { recruit, fight } = totalArmyCosts(fixturePatch, [{ unitId: "paladin", count: 4 }]);
    expect(formatCostTotal(recruit)).toBe("400 Gold");
    expect(formatCostTotal(fight)).toBe("40 Supplies");
  });

  it("says so when an amount is null", () => {
    const army = [
      { unitId: "paladin", count: 4 },
      { unitId: "skeleton", count: 10 },
    ];
    const { recruit, fight } = totalArmyCosts(fixturePatch, army);
    expect(recruit.hasUnknown).toBe(true);
    expect(formatCostTotal(recruit)).toBe("at least 400 Gold, some costs unknown");
    expect(formatCostTotal(fight)).toBe("90 Supplies");
  });

  it("treats an empty cost list as unknown, never as free", () => {
    const { recruit } = totalArmyCosts(fixturePatch, [{ unitId: "ghoul", count: 3 }]);
    expect(formatCostTotal(recruit)).toBe("unknown");
    const previewArmy = totalArmyCosts(preview, [{ unitId: "siege-engine", count: 1 }]);
    expect(formatCostTotal(previewArmy.recruit)).toBe("unknown");
    expect(formatCostTotal(previewArmy.fight)).toBe("unknown");
  });

  it("reports nothing for an empty plan", () => {
    expect(formatCostTotal(totalArmyCosts(fixturePatch, []).recruit)).toBe("nothing");
  });

  it("totals two buildings and an upgrade, adding the levels below the chosen one", () => {
    const plan = {
      stronghold: [
        { buildingId: "barracks", level: 2 },
        { buildingId: "crypt", level: 1 },
      ],
      upgrades: ["sharp-swords"],
    };
    const total = totalStrongholdCosts(fixturePatch, plan);
    expect(total.hasUnknown).toBe(false);
    expect(formatCostTotal(total)).toBe("550 Gold, 150 Supplies");
  });

  it("totals the troops the buildings produce at their chosen level", () => {
    const troops = totalTroopsProduced(fixturePatch, [
      { buildingId: "barracks", level: 2 },
      { buildingId: "crypt", level: 1 },
    ]);
    expect(troops.map(formatTroopTotal)).toEqual(["8 Paladin", "Skeleton: unknown"]);
  });
});

describe("share links", () => {
  const plan: PlanState = {
    v: 1,
    patch: "fixture-2",
    factionId: "red",
    army: [
      { unitId: "paladin", count: 12 },
      { unitId: "ghoul", count: 3 },
    ],
    enemy: [{ kind: "unitClass", id: "undead", count: 1 }],
    stronghold: [{ buildingId: "barracks", level: 2 }],
    upgrades: ["sharp-swords"],
  };

  it("returns the same plan after encode then decode", async () => {
    const param = await encodePlan(plan);
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
    const result = await decodePlan(param, getFixturePatch);
    expect(result).toEqual({ ok: true, plan, patch: fixturePatch });
  });

  it("round-trips a plan on the real preview patch", async () => {
    const real = { ...emptyPlan(preview.patch.id), army: [{ unitId: "war-elephant", count: 2 }] };
    const result = await decodePlan(await encodePlan(real), getPatch);
    expect(result.ok && result.plan).toEqual(real);
  });

  it("fails cleanly on a garbled link", async () => {
    for (const bad of ["", "not a link!", "AAAA", "%%%", "x".repeat(5000)]) {
      const result = await decodePlan(bad, getFixturePatch);
      expect(result.ok).toBe(false);
    }
  });

  it("fails cleanly on valid compression of something that is not a plan", async () => {
    const param = await encodePlan({ hello: "world" } as unknown as PlanState);
    expect((await decodePlan(param, getFixturePatch)).ok).toBe(false);
  });

  it("fails cleanly on a wrong version", async () => {
    const param = await encodePlan({ ...plan, v: 2 } as unknown as PlanState);
    expect((await decodePlan(param, getFixturePatch)).ok).toBe(false);
  });

  it("fails cleanly on an unknown patch or id", async () => {
    const unknownPatch = await encodePlan({ ...plan, patch: "fixture-9" });
    expect((await decodePlan(unknownPatch, getFixturePatch)).ok).toBe(false);
    const unknownUnit = await encodePlan({ ...plan, army: [{ unitId: "dragon", count: 1 }] });
    expect((await decodePlan(unknownUnit, getFixturePatch)).ok).toBe(false);
  });

  it("decodes a link pinned to an older patch on that patch", async () => {
    const old = { ...plan, patch: "fixture-1" };
    const result = await decodePlan(await encodePlan(old), getFixturePatch);
    expect(result).toEqual({ ok: true, plan: old, patch: olderFixturePatch });
  });
});
