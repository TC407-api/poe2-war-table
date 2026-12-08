import { describe, expect, it } from "vitest";
import { patchIndex } from "@/lib/game-data";
import { oversizedPlan } from "@/lib/planner/__fixtures__/patches";
import { MAX_PARAM_LENGTH } from "@/lib/planner/limits";
import { encodePlan, PlanTooLargeError } from "@/lib/planner/share-url";
import {
  checkCreateInput,
  hourOf,
  isOverCap,
  isSlugShape,
  KNOWN_PATCH_IDS,
  planDigest,
  SHORT_LINK_HOURLY_CAP,
  SLUG_LENGTH,
  slugCandidates,
} from "./short-links";

const patchId = patchIndex.current;

describe("encodePlan size limit", () => {
  it("refuses a plan whose link would pass the limit decoding uses", async () => {
    await expect(encodePlan(oversizedPlan())).rejects.toBeInstanceOf(PlanTooLargeError);
  });

  it("still encodes an ordinary plan under the limit", async () => {
    const param = await encodePlan({ ...oversizedPlan(), enemy: oversizedPlan().enemy.slice(0, 3) });
    expect(param.length).toBeLessThanOrEqual(MAX_PARAM_LENGTH);
  });
});

describe("checkCreateInput", () => {
  it("accepts base64url state for a known patch", () => {
    expect(checkCreateInput("abc-_XYZ09", patchId)).toBeNull();
    expect(KNOWN_PATCH_IDS).toEqual(patchIndex.patches.map((p) => p.id));
  });

  it("refuses state that is empty, too long or not base64url", () => {
    for (const state of ["", "a".repeat(MAX_PARAM_LENGTH + 1), "has space", "slash/", "plus+", "pad==", 42, null]) {
      expect(checkCreateInput(state, patchId)).toBe("bad-state");
    }
    expect(checkCreateInput("a".repeat(MAX_PARAM_LENGTH), patchId)).toBeNull();
  });

  it("refuses a patch that isn't in the index", () => {
    expect(checkCreateInput("abc", "made-up")).toBe("unknown-patch");
    expect(checkCreateInput("abc", "__proto__")).toBe("unknown-patch");
  });
});

describe("slugs", () => {
  it("are the same for the same plan and differ across plans or patches", async () => {
    const a = await planDigest(patchId, "abc");
    expect(await planDigest(patchId, "abc")).toBe(a);
    expect(await planDigest(patchId, "abd")).not.toBe(a);
    expect(await planDigest("other", "abc")).not.toBe(a);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("start at 10 characters and grow one at a time to 22", async () => {
    const candidates = slugCandidates(await planDigest(patchId, "abc"));
    expect(candidates[0]).toHaveLength(SLUG_LENGTH);
    expect(candidates.at(-1)).toHaveLength(22);
    candidates.forEach((slug, i) => i > 0 && expect(slug.startsWith(candidates[i - 1])).toBe(true));
    expect(candidates.every(isSlugShape)).toBe(true);
  });

  it("have a shape the page checks before any lookup", () => {
    expect(isSlugShape("AbCd_-1234")).toBe(true);
    for (const slug of ["short", "a".repeat(23), "has space!", "../../etc", "<script>", ""]) {
      expect(isSlugShape(slug)).toBe(false);
    }
  });
});

describe("hourly cap", () => {
  it("counts by clock hour", () => {
    expect(hourOf(Date.UTC(2026, 11, 7, 10, 0, 0))).toBe(hourOf(Date.UTC(2026, 11, 7, 10, 59, 59)));
    expect(hourOf(Date.UTC(2026, 11, 7, 11, 0, 0))).toBe(hourOf(Date.UTC(2026, 11, 7, 10, 0, 0)) + 1);
  });

  it("refuses once the hour has made the cap", () => {
    expect(SHORT_LINK_HOURLY_CAP).toBe(500);
    expect(isOverCap(SHORT_LINK_HOURLY_CAP - 1)).toBe(false);
    expect(isOverCap(SHORT_LINK_HOURLY_CAP)).toBe(true);
  });
});
