import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * The tables. Only `shortLinks` and `shortLinkHours` have functions so far
 * (convex/shortLinks.ts); the others wait for their features.
 * Convex adds `_creationTime` to every row, so no table keeps its own
 * created-at field.
 */

/** GGG's own realm names. Matches `Realm` in src/lib/game-data/schema.ts. */
const realm = v.union(v.literal("pc"), v.literal("xbox"), v.literal("sony"));

/** Matches `LeagueMode` in src/lib/game-data/schema.ts, stored flat. */
const leagueMode = {
  league: v.string(),
  hardcore: v.boolean(),
  ssf: v.boolean(),
};

const reviewStatus = v.union(v.literal("pending"), v.literal("accepted"), v.literal("rejected"));

const unitCount = v.object({ unitId: v.string(), count: v.number() });

export default defineSchema({
  shortLinks: defineTable({
    slug: v.string(),
    /** The encoded plan, exactly as it appears in a share link. */
    state: v.string(),
    patchId: v.string(),
  }).index("by_slug", ["slug"]),

  /** How many short links were made in each clock hour, for the global cap. */
  shortLinkHours: defineTable({
    /** Hours since 1970, from `hourOf` in src/lib/short-links.ts. */
    hour: v.number(),
    count: v.number(),
  }).index("by_hour", ["hour"]),

  battleReports: defineTable({
    patchId: v.string(),
    realm,
    ...leagueMode,
    playerFactionId: v.optional(v.string()),
    army: v.array(unitCount),
    enemy: v.array(unitCount),
    battle: v.optional(
      v.object({
        kind: v.union(v.literal("campaign"), v.literal("castle"), v.literal("other")),
        id: v.optional(v.string()),
      }),
    ),
    result: v.union(v.literal("win"), v.literal("loss")),
    notes: v.optional(v.string()),
    status: reviewStatus,
    /** A hash of the submitter, for rate limiting later. Never a raw identifier. */
    submitterKey: v.string(),
  }).index("by_patch_status", ["patchId", "status"]),

  corrections: defineTable({
    patchId: v.string(),
    /** `kind` is a plain string so a correction can also target rules and counters. */
    target: v.object({ kind: v.string(), id: v.string() }),
    field: v.string(),
    currentValue: v.optional(v.string()),
    proposedValue: v.string(),
    evidence: v.string(),
    evidenceUrl: v.optional(v.string()),
    realm,
    ...leagueMode,
    status: reviewStatus,
    /** A hash of the submitter, for rate limiting later. Never a raw identifier. */
    submitterKey: v.string(),
  }).index("by_status", ["status"]),
});
