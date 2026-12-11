import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  allArt,
  artFor,
  ENTITY_ART,
  FALLBACK_ART,
  type ArtRef,
  type EntityArtKind,
  pageArt,
  PAGE_ART,
} from "./art";
import { getCurrentPatch } from "./game-data";

const patch = getCurrentPatch();
const IDS: Record<EntityArtKind, string[]> = {
  units: patch.units.map((u) => u.id),
  factions: patch.factions.map((f) => f.id),
  classes: patch.unitClasses.map((c) => c.id),
  resources: patch.resources.map((r) => r.id),
};
const KINDS = Object.keys(IDS) as EntityArtKind[];
const SAMPLE: ArtRef = {
  src: "/art/sample.webp",
  alt: "",
  width: 8,
  height: 8,
};

describe("art map", () => {
  const hero = PAGE_ART.hero;
  afterEach(() => {
    delete ENTITY_ART.units["sample-unit"];
    delete FALLBACK_ART.units;
    PAGE_ART.hero = hero;
  });

  it("gives every id in the current patch its own art or its kind's fallback", () => {
    for (const kind of KINDS) {
      for (const id of IDS[kind]) {
        expect(artFor(kind, id)).toBe(
          ENTITY_ART[kind][id] ?? FALLBACK_ART[kind] ?? null,
        );
      }
    }
  });

  it("keys art only by ids that exist in the current patch", () => {
    for (const kind of KINDS) {
      for (const id of Object.keys(ENTITY_ART[kind]))
        expect(IDS[kind]).toContain(id);
    }
  });

  it("points every entry at a file in public/ with alt text set", () => {
    for (const ref of allArt()) {
      expect(ref.src).toMatch(/^\/art\/[a-z0-9-]+\.(webp|png)$/);
      expect(existsSync(join(process.cwd(), "public", ref.src))).toBe(true);
      if (ref.avif !== undefined) {
        expect(ref.avif).toMatch(/^\/art\/[a-z0-9-]+\.avif$/);
        expect(existsSync(join(process.cwd(), "public", ref.avif))).toBe(true);
      }
      expect(typeof ref.alt).toBe("string");
      expect(ref.width).toBeGreaterThan(0);
      expect(ref.height).toBeGreaterThan(0);
    }
  });

  it("prefers an id's own art, then the fallback, then nothing", () => {
    expect(artFor("units", "sample-unit")).toBeNull();
    FALLBACK_ART.units = SAMPLE;
    expect(artFor("units", "sample-unit")).toBe(SAMPLE);
    const own = { ...SAMPLE, src: "/art/own.webp" };
    ENTITY_ART.units["sample-unit"] = own;
    expect(artFor("units", "sample-unit")).toBe(own);
    expect(allArt()).toEqual(expect.arrayContaining([own, SAMPLE]));
  });

  it("returns page art or null", () => {
    expect(pageArt("hero")).toBe(hero);
    delete PAGE_ART.hero;
    expect(pageArt("hero")).toBeNull();
    PAGE_ART.hero = SAMPLE;
    expect(pageArt("hero")).toBe(SAMPLE);
  });

  it("holds paths and alt text only, no game data", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/art.ts"), "utf8");
    expect(source).not.toMatch(/data\/patches|game-data/);
  });
});
