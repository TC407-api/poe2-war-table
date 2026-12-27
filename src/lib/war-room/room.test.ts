import { describe, expect, it } from "vitest";
import { emptyPlan, type PlanState } from "@/lib/game-data/share-state";
import { fixturePatch } from "@/lib/planner/__fixtures__/patches";
import { counterMatrix } from "./matrix";
import {
  countVisit,
  DEFAULT_PREFS,
  parsePrefs,
  PREFS_KEY,
  shouldWelcome,
  tipFor,
  TIPS,
  TIP_VISITS,
} from "./prefs";
import { COMMANDS, runEntity, searchRoom } from "./search";

const patch = fixturePatch;
const empty = emptyPlan(patch.patch.id);
const plan = (change: Partial<PlanState>): PlanState => ({
  ...empty,
  ...change,
});
const labels = (query: string) => searchRoom(patch, query).map((r) => r.label);

describe("command search", () => {
  it("finds a unit by a few letters, ahead of looser matches", () => {
    expect(labels("pal")).toEqual(["Paladin"]);
    expect(labels("s")[0]).toBe("Skeleton");
  });

  it("finds units by class or faction, and classes and factions by name", () => {
    expect(labels("knight")).toEqual(["Knight", "Paladin"]);
    expect(labels("red")).toEqual(["Red", "Paladin", "Skeleton"]);
    expect(labels("unit undead")).toEqual(["Skeleton"]);
  });

  it("finds commands, and lists them when the box is empty", () => {
    expect(labels("reset")).toEqual(["Reset layout"]);
    expect(labels("maximize plan")).toEqual(["Maximize Plan"]);
    expect(labels("scouting")).toEqual(["Switch to Scouting layout"]);
    expect(labels("copy")).toEqual(["Copy share link"]);
    expect(labels("")).toEqual(COMMANDS.slice(0, 12).map((c) => c.label));
    expect(labels("open counters")).toEqual(["Open Counters"]);
  });

  it("returns nothing for no match, and never more than the limit", () => {
    expect(labels("zzz")).toEqual([]);
    expect(searchRoom(patch, "e", 3)).toHaveLength(3);
  });

  it("gives every result its own key", () => {
    for (const query of ["", "e", "a"]) {
      const keys = searchRoom(patch, query, 99).map((r) => r.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe("Enter and Shift+Enter on a result", () => {
  const paladin = { kind: "unit", id: "paladin" } as const;

  it("Enter adds a unit to the army once", () => {
    const added = runEntity(patch, empty, paladin, false);
    expect(added.plan?.army).toEqual([{ unitId: "paladin", count: 1 }]);
    expect(added.message).toBe("Paladin added to your army.");
    expect(runEntity(patch, added.plan!, paladin, false)).toEqual({
      plan: null,
      message: "Paladin is already in your army.",
    });
  });

  it("Enter refuses a unit of another faction", () => {
    const other = {
      ...patch,
      factions: [
        ...patch.factions,
        { ...patch.factions[0], id: "blue", name: "Blue" },
      ],
    };
    expect(
      runEntity(other, plan({ factionId: "blue" }), paladin, false),
    ).toEqual({
      plan: null,
      message: "Paladin belongs to another faction.",
    });
  });

  it("Shift+Enter adds a unit or a class as an enemy once", () => {
    const unit = runEntity(patch, empty, paladin, true);
    expect(unit.plan?.enemy).toEqual([
      { kind: "unit", id: "paladin", count: 1 },
    ]);
    const klass = runEntity(
      patch,
      unit.plan!,
      { kind: "unitClass", id: "undead" },
      true,
    );
    expect(klass.plan?.enemy).toHaveLength(2);
    expect(klass.message).toBe("Undead added as an enemy.");
    expect(runEntity(patch, klass.plan!, paladin, true).plan).toBeNull();
  });

  it("Enter picks a faction, and only inspects a class", () => {
    expect(
      runEntity(patch, empty, { kind: "faction", id: "red" }, false).plan
        ?.factionId,
    ).toBe("red");
    expect(
      runEntity(
        patch,
        plan({ factionId: "red" }),
        { kind: "faction", id: "red" },
        false,
      ).plan,
    ).toBeNull();
    expect(
      runEntity(patch, empty, { kind: "unitClass", id: "knight" }, false),
    ).toEqual({
      plan: null,
      message: "Knight is in the inspector.",
    });
    expect(
      runEntity(patch, empty, { kind: "unit", id: "gone" }, false).plan,
    ).toBeNull();
  });
});

describe("welcome and tips", () => {
  it("welcomes once, and only over an empty plan", () => {
    expect(shouldWelcome(DEFAULT_PREFS, true)).toBe(true);
    expect(shouldWelcome(DEFAULT_PREFS, false)).toBe(false);
    const closed = { ...DEFAULT_PREFS, welcomed: true };
    expect(shouldWelcome(parsePrefs(JSON.stringify(closed)), true)).toBe(false);
  });

  it("falls back to the defaults for anything it can't read", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("{oops")).toEqual(DEFAULT_PREFS);
    expect(
      parsePrefs(JSON.stringify({ ...DEFAULT_PREFS, version: 2 })),
    ).toEqual(DEFAULT_PREFS);
    expect(
      parsePrefs(JSON.stringify({ ...DEFAULT_PREFS, visits: -1 })),
    ).toEqual(DEFAULT_PREFS);
    expect(PREFS_KEY).toBe("war-table:war-room:prefs:v1");
  });

  it("rotates tips on early visits, then stops, and stays closed", () => {
    let prefs = DEFAULT_PREFS;
    const seen: (string | null)[] = [];
    for (let i = 0; i < TIP_VISITS + 1; i++) {
      seen.push(tipFor(prefs));
      prefs = countVisit(prefs);
    }
    expect(seen.slice(0, TIPS.length)).toEqual([...TIPS]);
    expect(seen[TIPS.length]).toBe(TIPS[0]);
    expect(seen[TIP_VISITS]).toBeNull();
    expect(tipFor({ ...DEFAULT_PREFS, tipsOff: true })).toBeNull();
    expect(countVisit({ ...DEFAULT_PREFS, visits: 1000 }).visits).toBe(1000);
  });
});

describe("counter matrix", () => {
  it("marks an army unit strong or weak against each enemy pick", () => {
    const matrix = counterMatrix(
      patch,
      plan({
        army: [
          { unitId: "paladin", count: 1 },
          { unitId: "skeleton", count: 1 },
        ],
        enemy: [
          { kind: "unitClass", id: "undead", count: 1 },
          { kind: "unit", id: "paladin", count: 1 },
          { kind: "unit", id: "ghoul", count: 1 },
        ],
      }),
    );
    expect(matrix.suggested).toBe(false);
    expect(matrix.columns.map((c) => c.name)).toEqual([
      "Undead",
      "Paladin",
      "Ghoul",
    ]);
    expect(matrix.rows.map((r) => [r.unit.name, ...r.cells])).toEqual([
      ["Paladin", "strong", "none", "strong"],
      ["Skeleton", "none", "weak", "none"],
    ]);
  });

  it("suggests units that beat a pick while the army is empty", () => {
    const matrix = counterMatrix(
      patch,
      plan({ enemy: [{ kind: "unit", id: "skeleton", count: 1 }] }),
    );
    expect(matrix.suggested).toBe(true);
    expect(matrix.rows.map((r) => [r.unit.name, ...r.cells])).toEqual([
      ["Paladin", "strong"],
    ]);
  });

  it("has no rows when nothing is known, and no columns without an enemy", () => {
    expect(
      counterMatrix(
        patch,
        plan({ enemy: [{ kind: "unitClass", id: "archer", count: 1 }] }),
      ).rows,
    ).toEqual([]);
    expect(
      counterMatrix(patch, plan({ army: [{ unitId: "ghoul", count: 2 }] })),
    ).toMatchObject({
      columns: [],
      rows: [{ cells: [] }],
    });
  });

  it("says mixed when each side counters the other", () => {
    const both = {
      ...patch,
      counters: [
        ...patch.counters,
        {
          ...patch.counters[1],
          id: "ghoul-beats-paladin",
          strong: patch.counters[1].weak,
          weak: patch.counters[1].strong,
        },
      ],
    };
    const matrix = counterMatrix(
      both,
      plan({
        army: [{ unitId: "paladin", count: 1 }],
        enemy: [{ kind: "unit", id: "ghoul", count: 1 }],
      }),
    );
    expect(matrix.rows[0].cells).toEqual(["both"]);
  });
});
