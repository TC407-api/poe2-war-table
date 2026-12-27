import { describe, expect, it } from "vitest";
import {
  activate,
  closePanel,
  defaultLayoutFor,
  defaultPresetFor,
  describePosition,
  dropTab,
  isComplete,
  joinPane,
  LAYOUT_KEY,
  locate,
  matchingPreset,
  MAX_COLUMNS,
  mergePane,
  movePanel,
  openPanel,
  openPanels,
  PANEL_IDS,
  parseLayout,
  pinHolds,
  preset,
  PRESET_IDS,
  railsFor,
  RAIL_MAX,
  RAIL_MIN,
  resizePanel,
  setColumnWidth,
  setDensity,
  setRail,
  setSplit,
  splitColumn,
  splitRow,
  swapPane,
  type Layout,
} from "./layout";

/** The centre as text: columns split by " | ", panes by " / ", the front tab in capitals. */
const shape = (layout: Layout) =>
  layout.columns
    .map((c) =>
      c.panes
        .map((p) => p.tabs.map((t) => (t === p.active ? t.toUpperCase() : t)).join("+"))
        .join(" / "),
    )
    .join(" | ");
const widths = (layout: Layout) => layout.columns.map((c) => c.width);
const roundTrip = (layout: Layout) => parseLayout(JSON.stringify(layout));

describe("presets", () => {
  it("are all complete layouts that fill the room", () => {
    for (const id of PRESET_IDS) expect(isComplete(preset(id))).toBe(true);
  });

  it("pick a stacked layout for tall windows and plan focus for wide ones", () => {
    expect(defaultPresetFor(1920, 1080)).toBe("plan-focus");
    expect(defaultPresetFor(1080, 1920)).toBe("tall");
  });

  it("start with the plan and the Codex in front, Compare and Counters as tabs behind", () => {
    expect(shape(preset("plan-focus"))).toBe("PLAN+compare | CODEX+counters");
    expect(shape(preset("tall"))).toBe("PLAN+compare / CODEX+counters");
  });

  it("fold the rails away on a window too narrow for three zones", () => {
    expect(railsFor(1920)).toMatchObject({ left: { open: true }, right: { open: true } });
    expect(railsFor(1280)).toMatchObject({ left: { open: true }, right: { open: false } });
    expect(railsFor(960)).toMatchObject({ left: { open: false }, right: { open: false } });
    expect(defaultLayoutFor(960, 1040).left.open).toBe(false);
    expect(isComplete(defaultLayoutFor(1080, 1920))).toBe(true);
  });

  it("are recognised until the centre is rearranged, whatever the rails and density", () => {
    const layout = setRail(setDensity(preset("scouting"), "comfortable"), "left", { open: false });
    expect(matchingPreset(layout)).toBe("scouting");
    expect(matchingPreset(movePanel(layout, "codex", "right"))).toBeNull();
  });
});

describe("parseLayout", () => {
  it("reads back a saved layout", () => {
    const layout = dropTab(preset("scouting"), "plan", { column: 0, pane: 0 }, "bottom");
    expect(roundTrip(layout)).toEqual(layout);
  });

  it("refuses missing, broken, foreign or incomplete layouts", () => {
    const good = preset("plan-focus");
    expect(parseLayout(null)).toBeNull();
    expect(parseLayout("{not json")).toBeNull();
    expect(parseLayout(JSON.stringify({ ...good, version: 3 }))).toBeNull();
    expect(parseLayout(JSON.stringify({ ...good, density: "huge" }))).toBeNull();
    expect(parseLayout(JSON.stringify({ ...good, closed: ["plan"] }))).toBeNull();
    expect(parseLayout(JSON.stringify({ ...good, left: { open: true, width: 400 } }))).toBeNull();
    const narrow = { ...good, columns: good.columns.map((c) => ({ ...c, width: 2 })) };
    expect(parseLayout(JSON.stringify(narrow))).toBeNull();
    const wrongFront = {
      ...good,
      columns: [{ width: 12, panes: [{ tabs: PANEL_IDS, active: "plan", height: 4 }] }],
    };
    expect(parseLayout(JSON.stringify(wrongFront))).not.toBeNull();
    wrongFront.columns[0].panes[0].tabs = ["plan", "counters", "codex"] as never;
    expect(parseLayout(JSON.stringify({ ...wrongFront, closed: ["compare"] }))).not.toBeNull();
    const stranger = preset("side-by-side");
    stranger.columns[0].panes[0].active = "codex";
    expect(parseLayout(JSON.stringify(stranger))).toBeNull();
  });

  it("drops a layout saved by the free grid, and uses a new key", () => {
    const v1 = {
      version: 1,
      density: "compact",
      columns: [
        { width: 7, panels: [{ id: "plan", height: 4, collapsed: false }] },
        { width: 5, panels: [{ id: "counters", height: 4, collapsed: false }] },
      ],
      closed: ["codex", "compare"],
    };
    expect(parseLayout(JSON.stringify(v1))).toBeNull();
    expect(LAYOUT_KEY).toBe("war-table:war-room:v2");
  });
});

describe("rails", () => {
  it("open, close and resize within limits, and survive a save and reload", () => {
    let layout = setRail(preset("plan-focus"), "left", { open: false });
    layout = setRail(layout, "right", { width: 24.4 });
    expect(layout.left.open).toBe(false);
    expect(layout.right.width).toBe(24);
    expect(roundTrip(layout)).toEqual(layout);
    expect(setRail(layout, "right", { width: 999 }).right.width).toBe(RAIL_MAX);
    expect(setRail(layout, "left", { width: 1 }).left.width).toBe(RAIL_MIN);
  });

  it("returns the same layout when nothing changes", () => {
    const layout = preset("plan-focus");
    expect(setRail(layout, "left", { open: true })).toBe(layout);
  });
});

describe("tabs", () => {
  it("brings a background tab to the front", () => {
    const layout = activate(preset("plan-focus"), "compare");
    expect(shape(layout)).toBe("plan+COMPARE | CODEX+counters");
    expect(activate(layout, "compare")).toBe(layout);
  });

  it("moves a tab into another pane, in front", () => {
    const layout = joinPane(preset("plan-focus"), "compare", { column: 1, pane: 0 });
    expect(shape(layout)).toBe("PLAN | codex+counters+COMPARE");
    expect(roundTrip(layout)).toEqual(layout);
  });

  it("drops the pane and column a tab leaves empty, and keeps the room full", () => {
    const layout = joinPane(preset("side-by-side"), "plan", { column: 3, pane: 0 });
    expect(shape(layout)).toBe("COUNTERS | CODEX | compare+PLAN");
    expect(widths(layout).reduce((a, b) => a + b)).toBe(12);
    expect(isComplete(layout)).toBe(true);
  });

  it("joining a pane it is already in only brings it to the front", () => {
    expect(shape(joinPane(preset("plan-focus"), "compare", { column: 0, pane: 0 }))).toBe(
      "plan+COMPARE | CODEX+counters",
    );
  });
});

describe("splitting", () => {
  it("splits a pane top and bottom when a tab is dropped on its edge", () => {
    const start = preset("plan-focus");
    expect(shape(dropTab(start, "counters", { column: 1, pane: 0 }, "bottom"))).toBe(
      "PLAN+compare | CODEX / COUNTERS",
    );
    expect(shape(dropTab(start, "compare", { column: 1, pane: 0 }, "top"))).toBe(
      "PLAN | COMPARE / CODEX+counters",
    );
  });

  it("splits side by side when a tab is dropped on a left or right edge", () => {
    const start = preset("plan-focus");
    const right = dropTab(start, "compare", { column: 0, pane: 0 }, "right");
    expect(shape(right)).toBe("PLAN | COMPARE | CODEX+counters");
    expect(widths(right)).toEqual([4, 3, 5]);
    expect(shape(dropTab(start, "counters", { column: 0, pane: 0 }, "left"))).toBe(
      "COUNTERS | PLAN+compare | CODEX",
    );
  });

  it("moves a whole column when its only panel is dropped on another edge", () => {
    const start = preset("side-by-side");
    const moved = dropTab(start, "plan", { column: 2, pane: 0 }, "right");
    expect(shape(moved)).toBe("COUNTERS | CODEX | PLAN | COMPARE");
    expect(widths(moved)).toEqual([3, 3, 3, 3]);
  });

  it("drops on the tab strip to join", () => {
    expect(shape(dropTab(preset("scouting"), "codex", { column: 1, pane: 0 }, "tabs"))).toBe(
      "counters+CODEX / PLAN+compare",
    );
  });

  it("refuses a split that would change nothing, or one column too many", () => {
    const start = preset("scouting");
    expect(dropTab(start, "codex", { column: 0, pane: 0 }, "top")).toBe(start);
    expect(dropTab(start, "codex", { column: 9, pane: 0 }, "tabs")).toBe(start);
    let full = joinPane(preset("side-by-side"), "compare", { column: 0, pane: 0 });
    full = splitColumn(full, "compare", 0);
    expect(full.columns).toHaveLength(MAX_COLUMNS);
    full = joinPane(full, "plan", { column: 1, pane: 0 });
    full = splitColumn(splitRow(full, "plan", 0, 1), "codex", 0);
    expect(full.columns.length).toBeLessThanOrEqual(MAX_COLUMNS);
    expect(isComplete(full)).toBe(true);
  });

  it("swaps a split pane with its neighbour and keeps the sizes in place", () => {
    const split = setSplit(preset("tall"), 0, 0, 9);
    const swapped = swapPane(split, "plan");
    expect(shape(swapped)).toBe("CODEX+counters / PLAN+compare");
    expect(swapped.columns[0].panes.map((p) => p.height)).toEqual([9, 3]);
    expect(shape(swapPane(preset("plan-focus"), "codex"))).toBe("CODEX+counters | PLAN+compare");
  });

  it("folds a split back into tabs", () => {
    const split = dropTab(preset("plan-focus"), "counters", { column: 1, pane: 0 }, "bottom");
    expect(shape(mergePane(split, "counters"))).toBe("PLAN+compare | codex+COUNTERS");
    const one = mergePane(preset("plan-focus"), "plan");
    expect(shape(one)).toBe("codex+counters+PLAN+compare");
    expect(widths(one)).toEqual([12]);
    expect(mergePane(one, "plan")).toBe(one);
    expect(swapPane(one, "plan")).toBe(one);
  });
});

describe("keyboard moves", () => {
  it("joins the pane in that direction", () => {
    expect(shape(movePanel(preset("plan-focus"), "compare", "right"))).toBe(
      "PLAN | codex+counters+COMPARE",
    );
    expect(shape(movePanel(preset("tall"), "codex", "up"))).toBe("plan+compare+CODEX / COUNTERS");
  });

  it("splits off past the last pane or column", () => {
    expect(shape(movePanel(preset("plan-focus"), "compare", "down"))).toBe(
      "PLAN / COMPARE | CODEX+counters",
    );
    expect(shape(movePanel(preset("plan-focus"), "plan", "left"))).toBe(
      "PLAN | COMPARE | CODEX+counters",
    );
    expect(shape(movePanel(preset("plan-focus"), "counters", "right"))).toBe(
      "PLAN+compare | CODEX | COUNTERS",
    );
  });

  it("does nothing for a panel alone at the edge, or a closed panel", () => {
    const start = preset("side-by-side");
    expect(movePanel(start, "plan", "left")).toBe(start);
    expect(movePanel(start, "plan", "up")).toBe(start);
    const closed = closePanel(start, "compare");
    expect(movePanel(closed, "compare", "left")).toBe(closed);
  });

  it("never makes more columns than the room allows", () => {
    let layout = preset("side-by-side");
    for (const id of PANEL_IDS)
      for (const direction of ["left", "right", "up", "down"] as const) {
        layout = movePanel(layout, id, direction);
        expect(layout.columns.length).toBeLessThanOrEqual(MAX_COLUMNS);
        expect(isComplete(layout)).toBe(true);
      }
  });
});

describe("resizing", () => {
  it("trades width with the neighbour within limits", () => {
    const start = preset("plan-focus");
    expect(widths(setColumnWidth(start, 0, 8))).toEqual([8, 4]);
    expect(widths(setColumnWidth(start, 0, 99))).toEqual([10, 2]);
    expect(widths(setColumnWidth(start, 1, 6))).toEqual([6, 6]);
    expect(widths(resizePanel(start, "plan", "left"))).toEqual([6, 6]);
    expect(setColumnWidth(start, 0, 7)).toBe(start);
  });

  it("leaves a single column alone", () => {
    const one = preset("tall");
    expect(setColumnWidth(one, 0, 6)).toBe(one);
  });

  it("changes pane height within limits", () => {
    const start = preset("tall");
    expect(resizePanel(start, "plan", "down").columns[0].panes[0].height).toBe(8);
    let layout = start;
    for (let i = 0; i < 20; i++) layout = resizePanel(layout, "codex", "up");
    expect(layout.columns[0].panes[1].height).toBe(1);
    expect(resizePanel(closePanel(start, "codex"), "codex", "up").closed).toContain("codex");
  });

  it("splits a stacked pair by drag", () => {
    const split = setSplit(preset("tall"), 0, 0, 6);
    expect(split.columns[0].panes.map((p) => p.height)).toEqual([6, 6]);
    expect(setSplit(split, 0, 0, 50).columns[0].panes.map((p) => p.height)).toEqual([11, 1]);
    expect(setSplit(split, 0, 1, 3)).toBe(split);
  });
});

describe("close and open", () => {
  it("closes a tab and reopens it in the narrowest column", () => {
    const closed = closePanel(preset("plan-focus"), "plan");
    expect(shape(closed)).toBe("COMPARE | CODEX+counters");
    expect(closed.closed).toEqual(["plan"]);
    expect(roundTrip(closed)).toEqual(closed);
    expect(shape(openPanel(closed, "plan"))).toBe("COMPARE | codex+counters+PLAN");
  });

  it("opens a panel in the pane that asked for it", () => {
    const closed = closePanel(preset("plan-focus"), "counters");
    expect(shape(openPanel(closed, "counters", { column: 0, pane: 0 }))).toBe(
      "plan+compare+COUNTERS | CODEX",
    );
    expect(shape(openPanel(closed, "counters", { column: 7, pane: 0 }))).toBe(
      "PLAN+compare | codex+COUNTERS",
    );
  });

  it("brings an open panel to the front instead", () => {
    expect(shape(openPanel(preset("plan-focus"), "counters"))).toBe(
      "PLAN+compare | codex+COUNTERS",
    );
  });

  it("never closes the last open panel", () => {
    let layout = preset("plan-focus");
    for (const id of PANEL_IDS) layout = closePanel(layout, id);
    expect(openPanels(layout)).toEqual(["compare"]);
    expect(isComplete(layout)).toBe(true);
  });

  it("sets density", () => {
    expect(setDensity(preset("plan-focus"), "comfortable").density).toBe("comfortable");
  });
});

describe("describePosition", () => {
  it("says where a panel is in words", () => {
    expect(describePosition(preset("plan-focus"), "codex")).toBe(
      "Codex: column 2 of 2, 5 of 12 wide, in tabs with Counters.",
    );
    expect(describePosition(preset("scouting"), "plan")).toBe(
      "Plan: column 2 of 2, 6 of 12 wide, second of 2 panes in it, in tabs with Compare.",
    );
    expect(describePosition(preset("side-by-side"), "plan")).toBe(
      "Plan: column 1 of 4, 3 of 12 wide.",
    );
    expect(describePosition(closePanel(preset("plan-focus"), "compare"), "compare")).toBe(
      "Compare is closed.",
    );
    expect(locate(preset("plan-focus"), "counters")).toEqual({ column: 1, pane: 0, tab: 1 });
  });
});

describe("the inspector pin", () => {
  it("holds only while the inspector is on screen", () => {
    expect(pinHolds(true, { desktop: true, rail: true, sheet: false })).toBe(true);
    expect(pinHolds(true, { desktop: false, rail: false, sheet: true })).toBe(true);
    expect(pinHolds(false, { desktop: true, rail: true, sheet: true })).toBe(false);
  });

  it("lets the next click through once a pinned inspector is hidden", () => {
    // A phone's sheet is closed although the saved desktop rail is still open.
    expect(pinHolds(true, { desktop: false, rail: true, sheet: false })).toBe(false);
    // Hiding the desktop rail with its toggle leaves the sheet flag set.
    expect(pinHolds(true, { desktop: true, rail: false, sheet: true })).toBe(false);
  });
});
