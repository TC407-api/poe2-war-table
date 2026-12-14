import { Patch, PatchIndex } from "./schema";

import rawIndex from "../../../data/patches/index.json";

import buildings from "../../../data/patches/preview-2026-12-03/buildings.json";
import campaignBattles from "../../../data/patches/preview-2026-12-03/campaign-battles.json";
import castles from "../../../data/patches/preview-2026-12-03/castles.json";
import commanders from "../../../data/patches/preview-2026-12-03/commanders.json";
import counters from "../../../data/patches/preview-2026-12-03/counters.json";
import factions from "../../../data/patches/preview-2026-12-03/factions.json";
import patch from "../../../data/patches/preview-2026-12-03/patch.json";
import resources from "../../../data/patches/preview-2026-12-03/resources.json";
import rules from "../../../data/patches/preview-2026-12-03/rules.json";
import unitClasses from "../../../data/patches/preview-2026-12-03/unit-classes.json";
import units from "../../../data/patches/preview-2026-12-03/units.json";
import upgrades from "../../../data/patches/preview-2026-12-03/upgrades.json";

import v100Buildings from "../../../data/patches/v1-0-0/buildings.json";
import v100CampaignBattles from "../../../data/patches/v1-0-0/campaign-battles.json";
import v100Castles from "../../../data/patches/v1-0-0/castles.json";
import v100Commanders from "../../../data/patches/v1-0-0/commanders.json";
import v100Counters from "../../../data/patches/v1-0-0/counters.json";
import v100Factions from "../../../data/patches/v1-0-0/factions.json";
import v100Patch from "../../../data/patches/v1-0-0/patch.json";
import v100Resources from "../../../data/patches/v1-0-0/resources.json";
import v100Rules from "../../../data/patches/v1-0-0/rules.json";
import v100UnitClasses from "../../../data/patches/v1-0-0/unit-classes.json";
import v100Units from "../../../data/patches/v1-0-0/units.json";
import v100Upgrades from "../../../data/patches/v1-0-0/upgrades.json";

/**
 * The registry maps each patch id to its JSON, loaded with static imports so
 * pages stay static. A new patch folder gets a new block of imports and a new
 * entry here; a published folder is never edited in place.
 */
export const patchIndex: PatchIndex = PatchIndex.parse(rawIndex);

export const patches: Record<string, Patch> = {
  "preview-2026-12-03": Patch.parse({
    patch,
    rules,
    resources,
    factions,
    unitClasses,
    units,
    counters,
    buildings,
    upgrades,
    castles,
    campaignBattles,
    commanders,
  }),
  "v1-0-0": Patch.parse({
    patch: v100Patch,
    rules: v100Rules,
    resources: v100Resources,
    factions: v100Factions,
    unitClasses: v100UnitClasses,
    units: v100Units,
    counters: v100Counters,
    buildings: v100Buildings,
    upgrades: v100Upgrades,
    castles: v100Castles,
    campaignBattles: v100CampaignBattles,
    commanders: v100Commanders,
  }),
};
