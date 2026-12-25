import { z } from "zod";

/**
 * The game-data schema. Every patch folder under data/patches holds one JSON
 * file per entity type, and each file is checked against a schema below.
 * The TypeScript types are inferred from the schemas, never written by hand.
 */

// ---------- Building blocks ----------

export const SOURCE_KINDS = ["preview", "datamined", "verified", "community"] as const;

/**
 * preview: GGG announcements and coverage. datamined: RePoE or poe2db exports.
 * verified: checked in game. community: player reports and corrections.
 */
export const SourceKind = z.enum(SOURCE_KINDS);
export type SourceKind = z.infer<typeof SourceKind>;

/** Kebab-case id, unique within its file. */
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "id must be kebab-case");

/**
 * A link stored in the data. Only https is accepted, so a data file can never
 * carry a `javascript:` or other script link into a page.
 */
export const HttpsUrl = z.url({ protocol: /^https$/ });

/**
 * A value with its source. Every number and every game fact uses this.
 * A null value means "not known yet"; the UI shows it as unknown.
 */
export function sourced<T extends z.ZodType>(value: T) {
  return z.strictObject({
    value: value.nullable(),
    source: SourceKind,
    ref: HttpsUrl.optional(),
    note: z.string().min(1).optional(),
  });
}
export type Sourced<T> = {
  value: T | null;
  source: SourceKind;
  ref?: string;
  note?: string;
};

export const SourcedNumber = sourced(z.number());
export const SourcedString = sourced(z.string().min(1));
export const SourcedBoolean = sourced(z.boolean());
export const SourcedStrings = sourced(z.array(z.string().min(1)));

/**
 * An amount of one resource. An empty Cost[] means the cost is not known yet,
 * never that the thing is free: free is an explicit amount of 0.
 */
export const Cost = z.strictObject({
  resourceId: Id,
  amount: SourcedNumber,
});
export type Cost = z.infer<typeof Cost>;

export const ENTITY_KINDS = ["unit", "unitClass", "building", "upgrade", "faction"] as const;

export const EntityRef = z.strictObject({
  kind: z.enum(ENTITY_KINDS),
  id: Id,
});
export type EntityRef = z.infer<typeof EntityRef>;

/** Fields every entity has. `source` and `ref` describe the entity itself. */
const entityBase = {
  id: Id,
  name: z.string().min(1),
  source: SourceKind,
  ref: HttpsUrl.optional(),
};

const BuildingRequirement = z.strictObject({
  buildingId: Id,
  level: z.int().positive(),
});

// ---------- Patch and league-wide rules ----------

/** `preview` is announcement data from before launch; `live` is data from the launched game. */
export const PatchStage = z.enum(["preview", "live"]);
export type PatchStage = z.infer<typeof PatchStage>;

export const PatchInfo = z.strictObject({
  id: Id,
  label: z.string().min(1),
  stage: PatchStage,
  gameVersion: z.string().min(1).nullable(),
  league: z.string().min(1),
  createdAt: z.iso.date(),
  sources: z.array(HttpsUrl),
});
export type PatchInfo = z.infer<typeof PatchInfo>;

export const CastleReward = z.strictObject({
  kind: z.enum(["itemRarity", "huntingGrounds", "treasury"]),
  /** null: the sources don't say whether the holder or the whole faction gets it. */
  appliesTo: z.enum(["holder", "faction"]).nullable(),
  amount: SourcedNumber,
});
export type CastleReward = z.infer<typeof CastleReward>;

export const Rules = z.strictObject({
  castleCount: SourcedNumber,
  maxCommanders: SourcedNumber,
  campaignBattles: SourcedNumber,
  newPointsOfInterest: SourcedNumber,
  buildingsAndUpgradesPerFaction: SourcedNumber,
  castleDifficultyScalesWithHoldings: SourcedBoolean,
  factionSwitch: z.strictObject({
    cost: sourced(z.array(Cost)),
    cooldownHours: SourcedNumber,
  }),
  castleRewards: z.array(CastleReward),
  commanderRules: z.strictObject({
    returnsItems: SourcedBoolean,
    keepsGold: SourcedBoolean,
    /** Plain labels, not resource ids. */
    consumes: SourcedStrings,
    /** Plain labels. */
    durationDependsOn: SourcedStrings,
  }),
});
export type Rules = z.infer<typeof Rules>;

// ---------- Entities ----------

export const Resource = z.strictObject({
  ...entityBase,
  use: SourcedString,
});
export type Resource = z.infer<typeof Resource>;

export const Faction = z.strictObject({
  ...entityBase,
  strongholdName: SourcedString,
});
export type Faction = z.infer<typeof Faction>;

export const UnitClass = z.strictObject({ ...entityBase });
export type UnitClass = z.infer<typeof UnitClass>;

export const Unit = z.strictObject({
  ...entityBase,
  /** Null when the unit is not tied to a faction, or the faction is unknown. */
  factionId: Id.nullable(),
  classIds: z.array(Id),
  role: SourcedString,
  playerRecruitable: SourcedBoolean,
  recruitCost: z.array(Cost),
  fightCost: z.array(Cost),
  /** Keys are filled from patch data. */
  stats: z.record(z.string().min(1), SourcedNumber),
  /** Building ids. */
  producedBy: z.array(Id),
});
export type Unit = z.infer<typeof Unit>;

export const Counter = z.strictObject({
  id: Id,
  strong: EntityRef,
  weak: EntityRef,
  source: SourceKind,
  ref: HttpsUrl.optional(),
  note: z.string().min(1).optional(),
});
export type Counter = z.infer<typeof Counter>;

export const BuildingLevel = z.strictObject({
  level: z.int().positive(),
  /** The cost of this level alone, not the running total. */
  cost: z.array(Cost),
  /** The troops this level unlocks or changes. Troops from lower levels carry over. */
  produces: z.array(
    z.strictObject({
      unitId: Id,
      amount: SourcedNumber,
      note: z.string().min(1).optional(),
    }),
  ),
  requires: z.array(BuildingRequirement),
});
export type BuildingLevel = z.infer<typeof BuildingLevel>;

export const Building = z.strictObject({
  ...entityBase,
  factionId: Id.nullable(),
  levels: z.array(BuildingLevel),
});
export type Building = z.infer<typeof Building>;

export const Upgrade = z.strictObject({
  ...entityBase,
  factionId: Id.nullable(),
  appliesTo: EntityRef,
  cost: z.array(Cost),
  requires: z.array(BuildingRequirement),
  effects: z.array(
    z.strictObject({
      text: z.string().min(1),
      stat: z.string().min(1).optional(),
      amount: SourcedNumber,
    }),
  ),
});
export type Upgrade = z.infer<typeof Upgrade>;

export const Castle = z.strictObject({
  ...entityBase,
  region: z.string().min(1).nullable(),
  rewards: z.array(CastleReward),
});
export type Castle = z.infer<typeof Castle>;

export const CampaignBattle = z.strictObject({
  ...entityBase,
  act: z.int().positive().nullable(),
  enemyUnitIds: z.array(Id),
});
export type CampaignBattle = z.infer<typeof CampaignBattle>;

export const Commander = z.strictObject({ ...entityBase });
export type Commander = z.infer<typeof Commander>;

// ---------- A whole patch ----------

/** One key per JSON file in a patch folder. */
export const Patch = z.strictObject({
  patch: PatchInfo,
  rules: Rules,
  resources: z.array(Resource),
  factions: z.array(Faction),
  unitClasses: z.array(UnitClass),
  units: z.array(Unit),
  counters: z.array(Counter),
  buildings: z.array(Building),
  upgrades: z.array(Upgrade),
  castles: z.array(Castle),
  campaignBattles: z.array(CampaignBattle),
  commanders: z.array(Commander),
});
export type Patch = z.infer<typeof Patch>;

/** Maps each key of a Patch to its file name inside a patch folder. */
export const PATCH_FILES = {
  patch: "patch.json",
  rules: "rules.json",
  resources: "resources.json",
  factions: "factions.json",
  unitClasses: "unit-classes.json",
  units: "units.json",
  counters: "counters.json",
  buildings: "buildings.json",
  upgrades: "upgrades.json",
  castles: "castles.json",
  campaignBattles: "campaign-battles.json",
  commanders: "commanders.json",
} as const satisfies Record<keyof Patch, string>;

export const PatchIndex = z.strictObject({
  current: Id,
  patches: z.array(
    z.strictObject({
      id: Id,
      label: z.string().min(1),
      gameVersion: z.string().min(1).nullable(),
      createdAt: z.iso.date(),
    }),
  ),
});
export type PatchIndex = z.infer<typeof PatchIndex>;

// ---------- Shared types for records people submit ----------

/** GGG's own realm names. */
export const Realm = z.enum(["pc", "xbox", "sony"]);
export type Realm = z.infer<typeof Realm>;

/**
 * Stored with every battle report and correction from the start. GGG's 1.0.0 patch
 * notes (https://pathofexile2.com/community/post/683) say the Standard, Hardcore and
 * SSF versions of the league share the same core mechanics, and that Hardcore falls
 * back to Standard Conquerors of Wraeclast on death. Whether they share one faction
 * war, and how consoles fit it, is still unknown.
 */
export const LeagueMode = z.strictObject({
  league: z.string().min(1),
  hardcore: z.boolean(),
  ssf: z.boolean(),
});
export type LeagueMode = z.infer<typeof LeagueMode>;

/** One line per schema problem, each starting with the place it was found. */
export function describeIssues(where: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    return `${where}: ${path}${issue.message}`;
  });
}
