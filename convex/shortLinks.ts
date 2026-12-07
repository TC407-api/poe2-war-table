import { v } from "convex/values";
import {
  checkCreateInput,
  hourOf,
  isOverCap,
  isSlugShape,
  planDigest,
  slugCandidates,
  type CreateResult,
} from "../src/lib/short-links";
import { mutation, query, type MutationCtx } from "./_generated/server";

/**
 * Short links. Two public functions and nothing else: there is no list, so
 * nobody can read every link. A row holds the slug, the plan's `p` value and
 * its patch id, and nothing about who made it. The rules live in
 * src/lib/short-links.ts, where they are tested.
 */

/** Counts one new link against this hour's cap. False when the cap is reached. */
async function takeHourlySlot(ctx: MutationCtx): Promise<boolean> {
  const hour = hourOf(Date.now());
  const row = await ctx.db
    .query("shortLinkHours")
    .withIndex("by_hour", (q) => q.eq("hour", hour))
    .unique();
  if (row && isOverCap(row.count)) return false;
  if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
  else await ctx.db.insert("shortLinkHours", { hour, count: 1 });
  return true;
}

export const create = mutation({
  args: { state: v.string(), patchId: v.string() },
  handler: async (ctx, { state, patchId }): Promise<CreateResult> => {
    const refusal = checkCreateInput(state, patchId);
    if (refusal) return { refused: refusal };
    const digest = await planDigest(patchId, state);
    for (const slug of slugCandidates(digest)) {
      const row = await ctx.db
        .query("shortLinks")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique();
      // The same plan already has this slug: hand it back, add no row.
      if (row && row.state === state && row.patchId === patchId) return { slug };
      if (row) continue;
      if (!(await takeHourlySlot(ctx))) return { refused: "busy" };
      await ctx.db.insert("shortLinks", { slug, state, patchId });
      return { slug };
    }
    return { refused: "busy" };
  },
});

export const get = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    if (!isSlugShape(slug)) return null;
    const row = await ctx.db
      .query("shortLinks")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    return row ? { state: row.state, patchId: row.patchId } : null;
  },
});
