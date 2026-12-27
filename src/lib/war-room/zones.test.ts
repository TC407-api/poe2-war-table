import { describe, expect, it } from "vitest";
import { ICON_PATHS } from "@/components/icons/game-icons";
import { ENTITY_ICONS, FALLBACK_ICON, ICON_NAMES, iconFor } from "@/lib/art";
import { patches, patchIndex } from "@/lib/game-data/patches";
import { fixturePatch } from "@/lib/planner/__fixtures__/patches";
import { inspectTarget } from "./inspect";
import { planLinkPath } from "./paste-link";

const patch = fixturePatch;

describe("the inspector", () => {
  it("shows a unit with its faction, classes and both sides of its matchups", () => {
    const paladin = inspectTarget(patch, { kind: "unit", id: "paladin" });
    expect(paladin).toMatchObject({
      name: "Paladin",
      kind: "Unit",
      factionName: "Red",
      classes: [{ id: "knight", name: "Knight" }],
      strongAgainst: ["Undead", "Ghoul"],
      weakAgainst: [],
    });
    expect(paladin?.unit?.id).toBe("paladin");
  });

  it("shows a class with what it beats, what beats it and its units", () => {
    const undead = inspectTarget(patch, { kind: "unitClass", id: "undead" });
    expect(undead).toMatchObject({ kind: "Class", strongAgainst: [], weakAgainst: ["Knight"] });
    expect(undead?.units.map((u) => u.id)).toEqual(["skeleton"]);
    expect(inspectTarget(patch, { kind: "unitClass", id: "knight" })?.strongAgainst).toEqual(["Undead"]);
  });

  it("shows a faction with its units and no made-up matchups", () => {
    const red = inspectTarget(patch, { kind: "faction", id: "red" });
    expect(red).toMatchObject({ kind: "Faction", strongAgainst: [], weakAgainst: [] });
    expect(red?.units.map((u) => u.id)).toEqual(["paladin", "skeleton"]);
  });

  it("is null for an id the patch does not have", () => {
    for (const kind of ["unit", "unitClass", "faction"] as const)
      expect(inspectTarget(patch, { kind, id: "nope" })).toBeNull();
  });
});

describe("a pasted plan link", () => {
  it("keeps only the plan or the slug, never the host it was pasted with", () => {
    expect(planLinkPath("https://poe2-war-table.vercel.app/plan?p=AbC_-123")).toBe("/plan?p=AbC_-123");
    expect(planLinkPath("  https://evil.example/plan?p=AbC_-123  ")).toBe("/plan?p=AbC_-123");
    expect(planLinkPath("/counters?p=abc#room=1")).toBe("/plan?p=abc");
    expect(planLinkPath("https://evil.example/s/abcdefgh12")).toBe("/s/abcdefgh12");
  });

  it("refuses anything that is not a plan link", () => {
    for (const text of [
      "",
      "hello",
      "https://poe2-war-table.vercel.app/plan",
      "https://x.example/plan?p=<script>",
      "https://x.example/plan?p=a%2Fb",
      "https://x.example/s/short",
      "https://x.example/s/has.dot.in.it",
      "javascript:alert(1)",
      `https://x.example/plan?p=${"a".repeat(5000)}`,
    ])
      expect(planLinkPath(text), text).toBeNull();
  });
});

describe("class and resource icons", () => {
  it("draws every icon name", () => {
    for (const name of ICON_NAMES) expect(ICON_PATHS[name], name).toMatch(/^M/);
  });

  it("maps only to icons that exist", () => {
    for (const kind of ["classes", "resources"] as const)
      for (const name of Object.values(ENTITY_ICONS[kind])) expect(ICON_NAMES).toContain(name);
  });

  it("gives every class and resource in every patch an icon, or the fallback", () => {
    for (const data of Object.values(patches)) {
      for (const c of data.unitClasses) expect(ICON_NAMES).toContain(iconFor("classes", c.id));
      for (const r of data.resources) expect(ICON_NAMES).toContain(iconFor("resources", r.id));
    }
    expect(iconFor("classes", "not-a-class")).toBe(FALLBACK_ICON);
  });

  it("has an icon of its own for every class and resource in the current data", () => {
    const current = patches[patchIndex.current];
    for (const c of current.unitClasses) expect(ENTITY_ICONS.classes[c.id], c.id).toBeDefined();
    for (const r of current.resources) expect(ENTITY_ICONS.resources[r.id], r.id).toBeDefined();
  });
});
