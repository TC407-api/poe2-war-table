import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FactionCards, FactionTable, NONE_YET } from "@/components/compare/faction-compare";
import { SOURCE_KINDS, type Faction, type Patch, type Unit } from "@/lib/game-data/schema";
import { checkPatchReferences } from "@/lib/game-data/validate";
import { buildPatch, fixturePatch } from "@/lib/planner/__fixtures__/patches";
import { compareFactions } from "@/lib/planner/compare";
import { AboutDataSource, AboutThanks, HomeDataNote } from "./data-stage";
import { SOURCE_LABELS, SourceBadge } from "./source-badge";
import { SourcedValue } from "./sourced-value";
import { SiteFooter } from "./site-footer";
import { DISCLAIMER } from "@/lib/site";

const render = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

describe("SourceBadge", () => {
  it("shows the word for each kind", () => {
    for (const kind of SOURCE_KINDS) {
      expect(render(createElement(SourceBadge, { source: kind }))).toContain(`>${SOURCE_LABELS[kind]}<`);
    }
  });

  it("links an https ref in a new tab with noopener noreferrer", () => {
    const html = render(createElement(SourceBadge, { source: "preview", sourceRef: "https://example.com/news" }));
    expect(html).toContain('href="https://example.com/news"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders no link for a ref that is not https", () => {
    for (const sourceRef of ["http://example.com", "javascript:alert(1)", "//example.com", ""]) {
      const html = render(createElement(SourceBadge, { source: "community", sourceRef }));
      expect(html).not.toContain("<a");
      expect(html).not.toContain("href");
    }
  });

  it("puts a null value as unknown next to its badge", () => {
    const html = render(createElement(SourcedValue, { sourced: { value: null, source: "datamined" } }));
    expect(html).toMatch(/^unknown <span[^>]*>Datamined<\/span>$/);
  });
});

/** The fixture patch plus a "blue" faction with one unit, and a "green" faction nobody knows anything about. */
function threeFactionPatch(): Patch {
  const faction = (id: string, name: string, stronghold: string | null): Faction => ({
    id,
    name,
    source: "community",
    strongholdName: { value: stronghold, source: "community" },
  });
  const ghoul = fixturePatch.units.find((u) => u.id === "ghoul") as Unit;
  return {
    ...fixturePatch,
    factions: [...fixturePatch.factions, faction("blue", "Blue", "Blue Hall"), faction("green", "Green", null)],
    units: fixturePatch.units.map((u) => (u.id === "ghoul" ? { ...ghoul, factionId: "blue", classIds: ["archer"] } : u)),
  };
}

describe("compareFactions", () => {
  const patch = threeFactionPatch();
  const columns = compareFactions(patch);
  const byId = Object.fromEntries(columns.map((c) => [c.faction.id, c]));

  it("uses a patch that passes the reference checks", () => {
    expect(checkPatchReferences(patch)).toEqual([]);
  });

  it("puts each unit, class and counter in its faction's column", () => {
    expect(columns.map((c) => c.faction.id)).toEqual(["red", "blue", "green"]);
    expect(byId.red.units.map((u) => u.id)).toEqual(["paladin", "skeleton"]);
    expect(byId.red.classes.map((c) => c.id)).toEqual(["knight", "undead"]);
    expect(byId.red.strongAgainst.map((m) => m.counter.id)).toEqual(["knight-beats-undead", "paladin-beats-ghoul"]);
    expect(byId.red.weakAgainst.map((m) => m.counter.id)).toEqual(["knight-beats-undead"]);
    expect(byId.blue.units.map((u) => u.id)).toEqual(["ghoul"]);
    expect(byId.blue.classes.map((c) => c.id)).toEqual(["archer"]);
    expect(byId.blue.weakAgainst.map((m) => m.counter.id)).toEqual(["paladin-beats-ghoul"]);
    expect(byId.blue.strongAgainst).toEqual([]);
  });

  it("counts a faction's own buildings and upgrades plus the shared ones", () => {
    expect(byId.red.buildings.map((b) => b.id)).toEqual(["barracks", "crypt"]);
    expect(byId.red.upgrades.map((u) => u.id)).toEqual(["sharp-swords"]);
    expect(byId.blue.buildings.map((b) => b.id)).toEqual(["crypt"]);
    expect(byId.blue.upgrades).toEqual([]);
  });

  it("leaves a faction with nothing known empty", () => {
    expect(byId.green).toMatchObject({ units: [], classes: [], strongAgainst: [], weakAgainst: [] });
  });

  it("renders the unknown text for that faction in the table and the cards", () => {
    const props = { patch, columns, planHrefs: { red: "/plan?p=x" } };
    for (const component of [FactionTable, FactionCards]) {
      const html = render(createElement(component, props));
      const cells = [...html.matchAll(/data-faction="green"[^>]*>([\s\S]*?)<\/(td|li)>/g)].map((m) => m[1]).join("");
      expect(cells).toContain(`${NONE_YET}`);
      expect(cells).toContain("unknown");
      expect(html).toContain('href="/codex#unit-ghoul"');
      expect(html).toContain('href="/plan?p=x"');
    }
  });
});

describe("data stage text", () => {
  const preview = buildPatch("fixture-preview", "preview").patch;
  const live = buildPatch("fixture-live", "live").patch;
  const text = (element: Parameters<typeof render>[0]) => render(element).replace(/<[^>]*>/g, "").replace(/\s+/g, " ");

  it("says the numbers are preview data while the patch is preview", () => {
    expect(text(createElement(HomeDataNote, { patch: preview }))).toBe(
      "The numbers are preview data until the league launches. Anything that has not been announced is shown as unknown.",
    );
    expect(text(createElement(AboutDataSource, { patch: preview }))).toContain(
      "Right now War Table holds preview data: what Grinding Gear Games has announced about the Test League league",
    );
  });

  it("drops the preview sentence once the patch is live", () => {
    const home = text(createElement(HomeDataNote, { patch: live }));
    expect(home).toBe(
      "Each number is labelled with where it came from. Anything that is not known yet is shown as unknown.",
    );
    const about = text(createElement(AboutDataSource, { patch: live }));
    expect(about).not.toMatch(/preview/i);
    for (const element of [createElement(AboutDataSource, { patch: live }), createElement(AboutThanks, { patch: live })]) {
      expect(text(element)).not.toMatch(/RePoE|poe2db/);
    }
  });
});

describe("SiteFooter", () => {
  it("keeps the disclaimer word for word", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(html).toContain(DISCLAIMER);
  });
});
