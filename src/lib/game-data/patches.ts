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
};
