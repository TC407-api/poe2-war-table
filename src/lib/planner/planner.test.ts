import { describe, expect, it } from "vitest";
import { getPatch } from "@/lib/game-data";
import { patches } from "@/lib/game-data/patches";
import { emptyPlan, selectFaction, type PlanState } from "@/lib/game-data/share-state";
import { checkPatchReferences } from "@/lib/game-data/validate";
import { fixturePatch, getFixturePatch, olderFixturePatch } from "./__fixtures__/patches";
import { compareFactions } from "./compare";
import { adviseAgainst, findStrengths, findWeaknesses } from "./counters";
import { decodePlan, encodePlan, PlanTooLargeError } from "./share-url";
import {
  formatCostTotal,
  formatTroopTotal,
  totalArmyCosts,
  totalStrongholdCosts,
  totalTroopsProduced,
} from "./totals";

const preview = patches["preview-2026-12-03"];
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

  it("returns no counters for an unknown enemy unit", () => {
    const [advice] = adviseAgainst(fixturePatch, [{ kind: "unit", id: "missing-unit" }]);
    expect(advice.name).toBe("missing-unit");
    expect(advice.counters).toEqual([]);
  });

  it("returns an empty unit list when a counter points at a non-unit entity", () => {
    const withBuildingCounter = {
      ...fixturePatch,
      counters: [
        ...fixturePatch.counters,
        {
          id: "crypt-beats-paladin",
          strong: { kind: "building" as const, id: "crypt" },
          weak: { kind: "unit" as const, id: "paladin" },
          note: "building counter",
          source: "preview" as const,
          sourceUrl: null,
        },
      ],
    };
    const [advice] = adviseAgainst(withBuildingCounter, [{ kind: "unit", id: "paladin" }]);
    expect(advice.counters).toHaveLength(1);
    expect(advice.counters[0].otherName).toBe("Crypt");
    expect(advice.counters[0].units).toEqual([]);
  });
});

describe("compareFactions", () => {
  it("deduplicates shared class counters across multiple units in the same faction", () => {
    const twoKnights = {
      ...fixturePatch,
      units: [
        ...fixturePatch.units,
        { ...fixturePatch.units[0], id: "crusader", name: "Crusader" },
      ],
    };
    const [red] = compareFactions(twoKnights);
    expect(red.units.map((u) => u.id)).toEqual(["paladin", "skeleton", "crusader"]);
    expect(red.strongAgainst.map((m) => m.counter.id)).toEqual([
      "knight-beats-undead",
      "paladin-beats-ghoul",
    ]);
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

  it("keeps the troops of lower levels when a higher level only adds to the building", () => {
    const patch = patches["v1-0-0"];
    const made = (buildingId: string, level: number) =>
      totalTroopsProduced(patch, [{ buildingId, level }]).map((t) => t.unitId);
    // Level 2 makes training cheaper and lists no troop of its own.
    expect(made("red-guard-barracks", 2)).toEqual(["faridun-heavy-infantry"]);
    // Level 3 lists only the troop it unlocks.
    expect(made("barracks", 3)).toEqual(["ezomyte-soldier", "ezomyte-champion"]);
    expect(made("barracks", 1)).toEqual(["ezomyte-soldier"]);
  });

  it("marks totals unknown for missing army units, buildings, levels, and upgrades", () => {
    const army = totalArmyCosts(fixturePatch, [{ unitId: "missing", count: 2 }]);
    expect(formatCostTotal(army.recruit)).toBe("unknown");
    expect(formatCostTotal(army.fight)).toBe("unknown");

    const stronghold = totalStrongholdCosts(fixturePatch, {
      stronghold: [{ buildingId: "missing-building", level: 1 }],
      upgrades: ["missing-upgrade"],
    });
    expect(formatCostTotal(stronghold)).toBe("unknown");

    expect(
      totalTroopsProduced(fixturePatch, [
        { buildingId: "missing-building", level: 1 },
        { buildingId: "barracks", level: 99 },
      ]),
    ).toEqual([]);
  });

  it("combines known and unknown troop production for the same unit and falls back to unitId", () => {
    const patchWithMixed = {
      ...fixturePatch,
      buildings: [
        ...fixturePatch.buildings,
        {
          ...fixturePatch.buildings[0],
          id: "outpost",
          name: "Outpost",
          levels: [
            {
              level: 1,
              cost: [],
              requires: [],
              produces: [
                { unitId: "paladin", amount: { value: null, source: "preview" as const } },
                { unitId: "mystery-unit", amount: { value: 3, source: "preview" as const } },
              ],
            },
          ],
        },
      ],
    };
    const troops = totalTroopsProduced(patchWithMixed, [
      { buildingId: "barracks", level: 2 },
      { buildingId: "outpost", level: 1 },
    ]);
    expect(troops.map(formatTroopTotal)).toEqual([
      "at least 8 Paladin, some amounts unknown",
      "3 mystery-unit",
    ]);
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

  it("removes incompatible choices on faction change but keeps neutral and enemy picks", () => {
    const start = { ...plan, stronghold: [...plan.stronghold, { buildingId: "crypt", level: 1 }] };
    const changed = selectFaction(fixturePatch, start, "blue");
    expect(changed).toEqual({
      ...start, factionId: "blue", army: [{ unitId: "ghoul", count: 3 }],
      stronghold: [{ buildingId: "crypt", level: 1 }], upgrades: [],
    });
    expect(selectFaction(fixturePatch, start, null)).toEqual({ ...start, factionId: null });
  });

  it("never charges a hidden Barracks in a Karui plan, including shared links", async () => {
    const patch = patches["v1-0-0"];
    const start = { ...emptyPlan(patch.patch.id), factionId: "ezomyte",
      army: [{ unitId: "ezomyte-soldier", count: 1 }], stronghold: [{ buildingId: "barracks", level: 2 }] };
    const changed = selectFaction(patch, start, "karui");
    expect(changed).toEqual({ ...emptyPlan(patch.patch.id), factionId: "karui" });
    expect(totalStrongholdCosts(patch, changed)).toEqual(totalStrongholdCosts(patch, emptyPlan(patch.patch.id)));
    expect((await decodePlan(await encodePlan(changed), getPatch)).ok).toBe(true);
    const invalid = await encodePlan({ ...start, factionId: "karui" });
    expect((await decodePlan(invalid, getPatch)).ok).toBe(false);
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

  it.each<[string, Partial<PlanState>]>([
    ["army unit", { army: [{ unitId: "paladin", count: 1 }, { unitId: "paladin", count: 2 }] }],
    ["enemy pick", { enemy: [{ kind: "unitClass", id: "undead", count: 1 }, { kind: "unitClass", id: "undead", count: 2 }] }],
    ["building", { stronghold: [{ buildingId: "barracks", level: 1 }, { buildingId: "barracks", level: 2 }] }],
    ["upgrade", { upgrades: ["sharp-swords", "sharp-swords"] }],
  ])("rejects a link that lists the same %s twice, which would count its cost twice", async (_, repeated) => {
    const param = await encodePlan({ ...plan, ...repeated });
    expect(await decodePlan(param, getFixturePatch)).toMatchObject({ ok: false });
  });

  it("accepts a unit and a class with the same id as two enemy picks", async () => {
    const sameId = {
      ...fixturePatch,
      units: [...fixturePatch.units, { ...fixturePatch.units[1], id: "undead", name: "Undead" }],
    };
    const enemy: PlanState["enemy"] = [
      { kind: "unitClass", id: "undead", count: 1 },
      { kind: "unit", id: "undead", count: 1 },
    ];
    const result = await decodePlan(await encodePlan({ ...plan, enemy }), () => sameId);
    expect(result.ok).toBe(true);
  });

  it("decodes a link pinned to an older patch on that patch", async () => {
    const old = { ...plan, patch: "fixture-1" };
    const result = await decodePlan(await encodePlan(old), getFixturePatch);
    expect(result).toEqual({ ok: true, plan: old, patch: olderFixturePatch });
  });

  it("throws PlanTooLargeError when the encoded link exceeds the URL limit", async () => {
    const upgrades = Array.from({ length: 400 }, (_, i) => `u-${i}-${(i * 2654435761).toString(36)}`);
    await expect(encodePlan({ ...plan, upgrades })).rejects.toBeInstanceOf(PlanTooLargeError);
  });

  it("rejects a compressed payload that inflates past the 64KB decompression limit", async () => {
    const bomb = await encodePlan({
      ...plan,
      upgrades: ["a".repeat(70_000)],
    });
    expect((await decodePlan(bomb, getFixturePatch)).ok).toBe(false);
  });
});
