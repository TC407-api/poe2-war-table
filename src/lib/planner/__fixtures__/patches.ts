import { Patch, type Cost, type Sourced } from "@/lib/game-data/schema";
import type { PatchLookup } from "@/lib/game-data/share-state";

/**
 * Made-up patches for tests only. They live with the tests, never under
 * data/patches, so they never ship. Nothing here is real game data.
 */

const src = { source: "community" as const };
const known = <T>(value: T | null): Sourced<T> => ({ value, ...src });
const cost = (resourceId: string, amount: number | null): Cost => ({
  resourceId,
  amount: known(amount),
});
const entity = (id: string, name: string) => ({ id, name, ...src });

const unit = (id: string, name: string, classIds: string[], recruit: Cost[], fight: Cost[]) => ({
  ...entity(id, name),
  factionId: classIds.length > 0 ? "red" : null,
  classIds,
  role: known<string>(null),
  playerRecruitable: known(true),
  recruitCost: recruit,
  fightCost: fight,
  stats: {},
  producedBy: [],
});

function buildPatch(id: string): Patch {
  return Patch.parse({
    patch: { id, label: id, gameVersion: null, league: "Test League", createdAt: "2026-01-01", sources: [] },
    rules: {
      castleCount: known(1),
      maxCommanders: known(1),
      campaignBattles: known(1),
      newPointsOfInterest: known(1),
      buildingsAndUpgradesPerFaction: known(1),
      castleDifficultyScalesWithHoldings: known(true),
      factionSwitch: { cost: known<Cost[]>(null), cooldownHours: known<number>(null) },
      castleRewards: [],
      commanderRules: {
        returnsItems: known(true),
        keepsGold: known(true),
        consumes: known<string[]>([]),
        durationDependsOn: known<string[]>([]),
      },
    },
    resources: [
      { ...entity("gold", "Gold"), use: known("test") },
      { ...entity("supplies", "Supplies"), use: known("test") },
    ],
    factions: [{ ...entity("red", "Red"), strongholdName: known("Red Fort") }],
    unitClasses: ["knight", "undead", "shield", "archer"].map((c) => entity(c, c[0].toUpperCase() + c.slice(1))),
    units: [
      unit("paladin", "Paladin", ["knight"], [cost("gold", 100)], [cost("supplies", 10)]),
      unit("skeleton", "Skeleton", ["undead"], [cost("gold", null)], [cost("supplies", 5)]),
      unit("ghoul", "Ghoul", [], [], []),
    ],
    counters: [
      {
        id: "knight-beats-undead",
        strong: { kind: "unitClass", id: "knight" },
        weak: { kind: "unitClass", id: "undead" },
        ...src,
        note: "class counter",
      },
      {
        id: "paladin-beats-ghoul",
        strong: { kind: "unit", id: "paladin" },
        weak: { kind: "unit", id: "ghoul" },
        ...src,
      },
    ],
    buildings: [
      {
        ...entity("barracks", "Barracks"),
        factionId: "red",
        levels: [
          { level: 1, cost: [cost("gold", 200), cost("supplies", 50)], produces: [{ unitId: "paladin", amount: known(5) }], requires: [] },
          { level: 2, cost: [cost("gold", 300)], produces: [{ unitId: "paladin", amount: known(8) }], requires: [] },
        ],
      },
      {
        ...entity("crypt", "Crypt"),
        factionId: null,
        levels: [
          { level: 1, cost: [cost("supplies", 100)], produces: [{ unitId: "skeleton", amount: known<number>(null) }], requires: [] },
        ],
      },
    ],
    upgrades: [
      {
        ...entity("sharp-swords", "Sharp Swords"),
        factionId: "red",
        appliesTo: { kind: "unit", id: "paladin" },
        cost: [cost("gold", 50)],
        requires: [{ buildingId: "barracks", level: 1 }],
        effects: [{ text: "More damage", amount: known<number>(null) }],
      },
    ],
    castles: [],
    campaignBattles: [],
    commanders: [],
  });
}

/** The current fixture patch. */
export const fixturePatch = buildPatch("fixture-2");
/** An older fixture patch, for links pinned to old data. */
export const olderFixturePatch = buildPatch("fixture-1");

const fixtures = new Map([fixturePatch, olderFixturePatch].map((p) => [p.patch.id, p]));

export const getFixturePatch: PatchLookup = (id) => fixtures.get(id);
