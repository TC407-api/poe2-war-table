import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CostTiles } from "@/components/plan/cost-tiles";
import { CounterMatrix } from "@/components/plan/counter-matrix";
import { FactionPicker } from "@/components/plan/faction-picker";
import { armyGroups, armyPicks, enemyGroups, enemyPicks, parseEnemyValue } from "@/components/plan/plan-options";
import { TilePicker } from "@/components/plan/tile-picker";
import { emptyPlan, type PlanState } from "@/lib/game-data/share-state";
import { fixturePatch } from "@/lib/planner/__fixtures__/patches";
import { totalArmyCosts } from "@/lib/planner/totals";
import { CELL_WORDS } from "@/lib/war-room/matrix";
import { preset } from "@/lib/war-room/layout";
import { ArmyRail } from "./army-rail";
import { Inspector } from "./inspector";
import { StatusBar } from "./status-bar";

const patch = fixturePatch;
const render = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);
const noop = () => {};
const plan = (change: Partial<PlanState>): PlanState => ({ ...emptyPlan(patch.patch.id), ...change });
const army = plan({
  factionId: "red",
  army: [{ unitId: "paladin", count: 3 }],
  enemy: [{ kind: "unitClass", id: "undead", count: 1 }],
});

describe("the tile pickers", () => {
  it("draws a pressed tile with a count for a picked unit and plain tiles for the rest", () => {
    const html = render(
      createElement(TilePicker, {
        label: "Your army",
        patch,
        groups: armyGroups(patch, "red"),
        picks: armyPicks(patch, army.army),
        resolve: (id: string) => ({ kind: "unit" as const, id }),
        emptyText: "No units yet.",
        addPhrase: "to your army",
        onAdd: noop,
        onCount: noop,
        onRemove: noop,
      }),
    );
    expect(html).toContain('data-pick="paladin" data-picked="true"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("1 picked: Paladin.");
    expect(html).toContain("How many Paladin");
    expect(html).toMatch(/data-pick="skeleton"(?! data-picked)/);
  });

  it("draws enemy classes as chips and enemy units as tiles, in two labelled groups", () => {
    const html = render(
      createElement(TilePicker, {
        label: "The enemy",
        patch,
        groups: enemyGroups(patch),
        picks: enemyPicks(patch, army.enemy),
        resolve: parseEnemyValue,
        showCounts: false,
        emptyText: "No enemies yet.",
        addPhrase: "as an enemy",
        onAdd: noop,
        onCount: noop,
        onRemove: noop,
      }),
    );
    expect(html).toContain('class="tile-chips"');
    expect(html).toContain('class="tile-grid"');
    expect(html).toContain('data-pick="unitClass:undead" data-picked="true"');
    expect(html).not.toContain("How many");
  });

  it("offers each faction and Not picked yet as one radio group", () => {
    const html = render(createElement(FactionPicker, { patch, value: "red", onChange: noop }));
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)).toHaveLength(patch.factions.length + 1);
    expect(html).toContain("Not picked yet");
    expect(html).toMatch(/aria-checked="true"[^>]*>.*?Red/);
  });
});

describe("cost tiles and the counter matrix", () => {
  it("shows a known cost as a number and an unknown one as words, never as zero", () => {
    const known = totalArmyCosts(patch, [{ unitId: "paladin", count: 3 }]);
    expect(render(createElement(CostTiles, { label: "Recruit", total: known.recruit }))).toContain(">300<");
    const unknown = totalArmyCosts(patch, [{ unitId: "skeleton", count: 2 }]);
    const html = render(createElement(CostTiles, { label: "Recruit", total: unknown.recruit }));
    expect(html).toContain("stat-unknown");
    expect(html).toContain("unknown");
    expect(html).not.toContain(">0<");
  });

  it("puts a word in every matrix cell, so colour is never the only cue", () => {
    const html = render(createElement(CounterMatrix, { patch, plan: army }));
    expect(html).toContain('data-cell="strong"');
    expect(html).toContain(CELL_WORDS.strong);
    expect(render(createElement(CounterMatrix, { patch, plan: plan({}) }))).toBe("");
  });
});

describe("the rails and the status bar", () => {
  it("keeps the army's size and costs in the left rail", () => {
    const html = render(createElement(ArmyRail, { patch, plan: army }));
    expect(html).toContain(">3<");
    expect(html).toContain(">300<");
    for (const title of ["Your army", "Enemy", "Counter advice"]) expect(html).toContain(title);
    expect(html).toContain("Against");
  });

  it("starts the inspector with its hint", () => {
    const html = render(
      createElement(Inspector, { patch, plan: army, update: noop, target: null, pinned: false, onPin: noop, onClose: noop }),
    );
    expect(html).toContain("Click a unit, class or faction to see it here.");
  });

  it("shows a unit with its source, matchups and both add buttons", () => {
    const html = render(
      createElement(Inspector, {
        patch,
        plan: plan({ factionId: "red" }),
        update: noop,
        target: { kind: "unit", id: "paladin" },
        pinned: false,
        onPin: noop,
        onClose: noop,
      }),
    );
    for (const text of ["Paladin", "Knight", "Strong against", "Weak against", "nothing known yet", "Add to my army", "Add as enemy", "Community"])
      expect(html, text).toContain(text);
  });

  it("names the data, the share state, the layout and the density", () => {
    const props = { patch, layout: preset("scouting"), tip: "A tip.", onLayouts: noop, onDensity: noop, onTipOff: noop };
    const html = render(createElement(StatusBar, { ...props, shared: true }));
    for (const text of [patch.patch.id, "preview data", "Plan saved in link", "Layout: Scouting", "Compact", "Tip: A tip."])
      expect(html, text).toContain(text);
    expect(render(createElement(StatusBar, { ...props, shared: false, tip: null }))).toContain("Not shared yet");
  });
});
