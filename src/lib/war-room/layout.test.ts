import { describe, expect, it } from "vitest";
import {
  closePanel,
  defaultPresetFor,
  describePosition,
  GRID_COLUMNS,
  isComplete,
  LAYOUT_KEY,
  locate,
  MAX_COLUMNS,
  MIN_WIDTH,
  movePanel,
  openPanel,
  parseLayout,
  placePanel,
  preset,
  PRESET_IDS,
  resizePanel,
  setColumnWidth,
  setDensity,
  setSplit,
  toggleCollapsed,
  type Layout,
} from "./layout";

const widths = (layout: Layout) => layout.columns.map((c) => c.width);
const ids = (layout: Layout) =>
  layout.columns.map((c) => c.panels.map((p) => p.id));

describe("presets", () => {
  it("are all complete layouts that fill the room", () => {
    for (const id of PRESET_IDS) expect(isComplete(preset(id))).toBe(true);
  });

  it("pick a stacked layout for tall windows and plan focus for wide ones", () => {
    expect(defaultPresetFor(1920, 1080)).toBe("plan-focus");
    expect(defaultPresetFor(1080, 1920)).toBe("tall");
  });
});

describe("parseLayout", () => {
  it("reads back a saved layout", () => {
    const layout = preset("scouting", "comfortable");
    expect(parseLayout(JSON.stringify(layout))).toEqual(layout);
  });

  it("refuses missing, broken, foreign or incomplete layouts", () => {
    expect(parseLayout(null)).toBeNull();
    expect(parseLayout("{not json")).toBeNull();
    expect(
      parseLayout(JSON.stringify({ ...preset("tall"), version: 2 })),
    ).toBeNull();
    expect(
      parseLayout(JSON.stringify({ ...preset("tall"), closed: ["plan"] })),
    ).toBeNull();
    const short = preset("plan-focus");
    short.columns[0].width = 3;
    expect(parseLayout(JSON.stringify(short))).toBeNull();
    expect(
      parseLayout(JSON.stringify({ ...preset("tall"), extra: "<script>" })),
    ).toEqual(preset("tall"));
  });

  it("uses a versioned key", () => {
    expect(LAYOUT_KEY).toMatch(/v1$/);
  });
});

describe("moving panels", () => {
  it("moves up and down within a column and stops at the ends", () => {
    const start = preset("plan-focus");
    const down = movePanel(start, "counters", "down");
    expect(ids(down)[1]).toEqual(["codex", "counters"]);
    expect(movePanel(down, "counters", "down")).toEqual(down);
    expect(movePanel(start, "counters", "up")).toEqual(start);
  });

  it("moves left and right between columns, keeping the room full", () => {
    const moved = movePanel(preset("plan-focus"), "counters", "left");
    expect(ids(moved)).toEqual([["counters", "plan"], ["codex"]]);
    expect(isComplete(moved)).toBe(true);
  });

  it("splits a shared column into a new one at the edge", () => {
    const moved = movePanel(preset("plan-focus"), "codex", "right");
    expect(ids(moved)).toEqual([["plan"], ["counters"], ["codex"]]);
    expect(widths(moved).reduce((a, b) => a + b)).toBe(GRID_COLUMNS);
  });

  it("drops an emptied column and gives its width back", () => {
    const moved = movePanel(preset("scouting"), "plan", "left");
    expect(ids(moved)).toEqual([["codex"], ["plan", "counters"]]);
    expect(isComplete(moved)).toBe(true);
  });

  it("does nothing for a panel alone at the edge, or a closed panel", () => {
    const start = preset("scouting");
    expect(movePanel(start, "codex", "left")).toEqual(start);
    expect(movePanel(preset("plan-focus"), "compare", "left")).toEqual(
      preset("plan-focus"),
    );
  });

  it("never makes more columns than the room allows", () => {
    const four = preset("side-by-side");
    expect(four.columns).toHaveLength(MAX_COLUMNS);
    const stacked = placePanel(four, "compare", 0, 1);
    expect(
      placePanel(stacked, "compare", stacked.columns.length, 0).columns,
    ).toHaveLength(MAX_COLUMNS);
  });

  it("places a panel by drop target", () => {
    const placed = placePanel(preset("side-by-side"), "compare", 0, 0);
    expect(ids(placed)).toEqual([["compare", "plan"], ["counters"], ["codex"]]);
    expect(isComplete(placed)).toBe(true);
    expect(ids(placePanel(placed, "plan", -1, 0))[0]).toEqual(["plan"]);
  });
});

describe("resizing", () => {
  it("trades width with the neighbour within limits", () => {
    const wider = resizePanel(preset("plan-focus"), "plan", "right");
    expect(widths(wider)).toEqual([8, 4]);
    expect(widths(setColumnWidth(wider, 0, 99))).toEqual([
      GRID_COLUMNS - MIN_WIDTH,
      MIN_WIDTH,
    ]);
    expect(
      widths(resizePanel(preset("plan-focus"), "counters", "right")),
    ).toEqual([6, 6]);
  });

  it("leaves a single column alone", () => {
    const one = placePanel(preset("plan-focus"), "plan", 1, 0);
    expect(one.columns).toHaveLength(1);
    expect(setColumnWidth(one, 0, 4)).toEqual(one);
  });

  it("changes panel height within limits", () => {
    const taller = resizePanel(preset("plan-focus"), "counters", "down");
    expect(taller.columns[1].panels[0].height).toBe(5);
    let short = preset("plan-focus");
    for (let i = 0; i < 20; i++) short = resizePanel(short, "counters", "up");
    expect(short.columns[1].panels[0].height).toBe(1);
  });

  it("splits a stacked pair by drag", () => {
    const split = setSplit(preset("plan-focus"), 1, 0, 6);
    expect(split.columns[1].panels.map((p) => p.height)).toEqual([6, 2]);
    expect(
      setSplit(split, 1, 0, 50).columns[1].panels.map((p) => p.height),
    ).toEqual([7, 1]);
    expect(setSplit(split, 1, 1, 3)).toEqual(split);
  });
});

describe("collapse, close and open", () => {
  it("collapses and reopens", () => {
    const collapsed = toggleCollapsed(preset("plan-focus"), "codex");
    expect(collapsed.columns[1].panels[1].collapsed).toBe(true);
    expect(openPanel(collapsed, "codex")).toEqual(preset("plan-focus"));
  });

  it("closes a panel and reopens it in the narrowest column", () => {
    const closed = closePanel(preset("plan-focus"), "plan");
    expect(closed.closed).toEqual(["compare", "plan"]);
    expect(isComplete(closed)).toBe(true);
    const reopened = openPanel(closed, "compare");
    expect(locate(reopened, "compare")).not.toBeNull();
    expect(isComplete(reopened)).toBe(true);
  });

  it("never closes the last open panel", () => {
    let layout = preset("plan-focus");
    layout = closePanel(closePanel(layout, "plan"), "counters");
    expect(closePanel(layout, "codex")).toEqual(layout);
  });

  it("sets density", () => {
    expect(setDensity(preset("tall"), "comfortable").density).toBe(
      "comfortable",
    );
  });
});

describe("describePosition", () => {
  it("says where a panel is in words", () => {
    expect(describePosition(preset("plan-focus"), "codex")).toBe(
      "Codex: column 2 of 2, 5 of 12 wide, second of 2 in it.",
    );
    expect(describePosition(preset("plan-focus"), "plan")).toBe(
      "Plan: column 1 of 2, 7 of 12 wide.",
    );
    expect(describePosition(preset("plan-focus"), "compare")).toBe(
      "Compare is closed.",
    );
  });
});
