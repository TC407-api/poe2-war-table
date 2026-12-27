import { z } from "zod";

/**
 * The War Room's layout: a left rail, a centre and a right inspector. The
 * centre is columns side by side, each a stack of panes, and each pane holds
 * one or more panels as tabs. Columns always fill the centre's width and each
 * stack fills its height, so no arrangement can make the page itself scroll.
 * Column widths are twelfths of the centre; pane heights are weights within a
 * column; rail widths are in rem. It is a preference saved in localStorage,
 * never part of a plan or a share link.
 */

export const PANEL_IDS = ["plan", "counters", "codex", "compare"] as const;
export type PanelId = (typeof PANEL_IDS)[number];

export const PANEL_LABELS: Record<PanelId, string> = {
  plan: "Plan",
  counters: "Counters",
  codex: "Codex",
  compare: "Compare",
};

export const GRID_COLUMNS = 12;
export const MIN_WIDTH = 2;
export const MAX_COLUMNS = 4;
export const MIN_HEIGHT = 1;
export const MAX_HEIGHT = 12;
export const RAIL_MIN = 12;
export const RAIL_MAX = 28;
/** v1 was the free grid of single panels; a saved v1 layout is dropped. */
export const LAYOUT_KEY = "war-table:war-room:v2";

const Pane = z.object({
  tabs: z.array(z.enum(PANEL_IDS)).min(1),
  active: z.enum(PANEL_IDS),
  height: z.number().int().min(MIN_HEIGHT).max(MAX_HEIGHT),
});
const Column = z.object({
  width: z.number().int().min(MIN_WIDTH).max(GRID_COLUMNS),
  panes: z.array(Pane).min(1),
});
const Rail = z.object({
  open: z.boolean(),
  width: z.number().int().min(RAIL_MIN).max(RAIL_MAX),
});
export const Layout = z.object({
  version: z.literal(2),
  density: z.enum(["compact", "comfortable"]),
  left: Rail,
  right: Rail,
  columns: z.array(Column).min(1).max(MAX_COLUMNS),
  closed: z.array(z.enum(PANEL_IDS)),
});
export type Layout = z.infer<typeof Layout>;
export type Pane = z.infer<typeof Pane>;
export type Rail = z.infer<typeof Rail>;
export type Density = Layout["density"];
export type RailSide = "left" | "right";
export type Rails = Pick<Layout, "left" | "right">;

const allPanes = (layout: Layout): Pane[] =>
  layout.columns.flatMap((c) => c.panes);

/** The panels that are open, in reading order. */
export function openPanels(layout: Layout): PanelId[] {
  return allPanes(layout).flatMap((p) => p.tabs);
}

/**
 * Every panel exactly once, open or closed, each pane showing one of its own
 * tabs, and the widths adding up to the room.
 */
export function isComplete(layout: Layout): boolean {
  const seen = [...openPanels(layout), ...layout.closed];
  const widths = layout.columns.reduce((sum, c) => sum + c.width, 0);
  return (
    seen.length === PANEL_IDS.length &&
    PANEL_IDS.every((id) => seen.includes(id)) &&
    allPanes(layout).every((p) => p.tabs.includes(p.active)) &&
    widths === GRID_COLUMNS
  );
}

/** A saved layout, or null when it is missing, from another version or broken. */
export function parseLayout(raw: string | null): Layout | null {
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = Layout.safeParse(json);
  return result.success && isComplete(result.data) ? result.data : null;
}

const pane = (tabs: PanelId[], height = 4, active = tabs[0]): Pane => ({
  tabs,
  active,
  height,
});

export const DEFAULT_RAILS: Rails = {
  left: { open: true, width: 16 },
  right: { open: true, width: 20 },
};

/**
 * Which rails start open: both need room beside the centre, so a half-width
 * window starts with them folded to the edges.
 */
export function railsFor(width: number): Rails {
  return {
    left: { ...DEFAULT_RAILS.left, open: width >= 1280 },
    right: { ...DEFAULT_RAILS.right, open: width >= 1600 },
  };
}

export const PRESET_IDS = [
  "plan-focus",
  "scouting",
  "side-by-side",
  "tall",
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export const PRESET_LABELS: Record<PresetId, string> = {
  "plan-focus": "Plan focus",
  scouting: "Scouting",
  "side-by-side": "Side by side",
  tall: "Stacked",
};

/** The preset layouts. Plan focus is the default on a wide window, Stacked on a tall one. */
export function preset(
  id: PresetId,
  density: Density = "compact",
  rails: Rails = DEFAULT_RAILS,
): Layout {
  const base = { version: 2 as const, density, ...rails, closed: [] };
  switch (id) {
    case "plan-focus":
      return {
        ...base,
        columns: [
          { width: 7, panes: [pane(["plan", "compare"])] },
          { width: 5, panes: [pane(["codex", "counters"])] },
        ],
      };
    case "scouting":
      return {
        ...base,
        columns: [
          { width: 6, panes: [pane(["codex"])] },
          { width: 6, panes: [pane(["counters"]), pane(["plan", "compare"])] },
        ],
      };
    case "side-by-side":
      return {
        ...base,
        columns: PANEL_IDS.map((panel) => ({
          width: 3,
          panes: [pane([panel])],
        })),
      };
    case "tall":
      return {
        ...base,
        columns: [
          {
            width: 12,
            panes: [
              pane(["plan", "compare"], 7),
              pane(["codex", "counters"], 5),
            ],
          },
        ],
      };
  }
}

/** The default for a window: stacked when it is taller than it is wide. */
export function defaultPresetFor(width: number, height: number): PresetId {
  return height > width ? "tall" : "plan-focus";
}

export function defaultLayoutFor(width: number, height: number): Layout {
  return preset(defaultPresetFor(width, height), "compact", railsFor(width));
}

/** The preset a layout's centre matches, for the status bar; null once it has been rearranged. */
const shape = (layout: Layout) =>
  JSON.stringify([
    layout.columns.map((c) => [
      c.width,
      c.panes.map((p) => [p.tabs, p.height]),
    ]),
    layout.closed,
  ]);

export function matchingPreset(layout: Layout): PresetId | null {
  // Which tab is in front is not part of a layout's shape.
  const centre = shape(layout);
  return PRESET_IDS.find((id) => shape(preset(id)) === centre) ?? null;
}

export type Place = { column: number; pane: number };

export function locate(
  layout: Layout,
  id: PanelId,
): (Place & { tab: number }) | null {
  for (let column = 0; column < layout.columns.length; column++) {
    const panes = layout.columns[column].panes;
    for (let p = 0; p < panes.length; p++) {
      const tab = panes[p].tabs.indexOf(id);
      if (tab >= 0) return { column, pane: p, tab };
    }
  }
  return null;
}

/** Splits the room's twelfths over `count` columns as evenly as whole numbers allow. */
function evenWidths(count: number): number[] {
  const base = Math.floor(GRID_COLUMNS / count);
  return Array.from(
    { length: count },
    (_, i) => base + (i < GRID_COLUMNS % count ? 1 : 0),
  );
}

/** Drops empty panes and columns, and makes the widths add up to the room again. */
function normalize(layout: Layout): Layout {
  let columns = layout.columns
    .map((c) => ({ ...c, panes: c.panes.filter((p) => p.tabs.length > 0) }))
    .filter((c) => c.panes.length > 0);
  const total = columns.reduce((sum, c) => sum + c.width, 0);
  if (columns.length > 0 && total !== GRID_COLUMNS) {
    // Give the difference to the widest column, or spread evenly if that breaks a limit.
    const widest = columns.reduce(
      (best, c, i) => (c.width > columns[best].width ? i : best),
      0,
    );
    const width = columns[widest].width + GRID_COLUMNS - total;
    const even = evenWidths(columns.length);
    columns =
      width >= MIN_WIDTH && width <= GRID_COLUMNS
        ? columns.map((c, i) => (i === widest ? { ...c, width } : c))
        : columns.map((c, i) => ({ ...c, width: even[i] }));
  }
  return { ...layout, columns };
}

/** The layout with one panel lifted out of its pane; empty panes are left for the caller to fill or drop. */
function without(layout: Layout, id: PanelId): Layout | null {
  if (!locate(layout, id)) return null;
  return {
    ...layout,
    columns: layout.columns.map((c) => ({
      ...c,
      panes: c.panes.map((p) => {
        if (!p.tabs.includes(id)) return p;
        const tabs = p.tabs.filter((t) => t !== id);
        return { ...p, tabs, active: p.active === id ? tabs[0] : p.active };
      }),
    })),
  };
}

const mapPane = (
  layout: Layout,
  at: Place,
  change: (p: Pane) => Pane,
): Layout => ({
  ...layout,
  columns: layout.columns.map((c, i) =>
    i !== at.column
      ? c
      : { ...c, panes: c.panes.map((p, j) => (j === at.pane ? change(p) : p)) },
  ),
});

/** Shows a panel that is a background tab. */
export function activate(layout: Layout, id: PanelId): Layout {
  const at = locate(layout, id);
  if (!at || layout.columns[at.column].panes[at.pane].active === id)
    return layout;
  return mapPane(layout, at, (p) => ({ ...p, active: id }));
}

/** Moves a panel into another pane as its front tab. */
export function joinPane(layout: Layout, id: PanelId, target: Place): Layout {
  const from = locate(layout, id);
  const targetPane = layout.columns[target.column]?.panes[target.pane];
  if (!from || !targetPane) return layout;
  if (from.column === target.column && from.pane === target.pane)
    return activate(layout, id);
  const taken = without(layout, id)!;
  return normalize(
    mapPane(taken, target, (p) => ({
      ...p,
      tabs: [...p.tabs, id],
      active: id,
    })),
  );
}

/**
 * Gives a panel a pane of its own at `index` in column `column`, splitting
 * that column top and bottom.
 */
export function splitRow(
  layout: Layout,
  id: PanelId,
  column: number,
  index: number,
): Layout {
  const taken = without(layout, id);
  if (!taken || !taken.columns[column]) return layout;
  const columns = taken.columns.map((c, i) => {
    if (i !== column) return c;
    const panes = [...c.panes];
    panes.splice(Math.max(0, Math.min(index, panes.length)), 0, pane([id]));
    return { ...c, panes };
  });
  return normalize({ ...taken, columns });
}

/**
 * Gives a panel a column of its own before column `index` (the column count
 * puts it at the right). The new column takes half of the widest one.
 */
export function splitColumn(
  layout: Layout,
  id: PanelId,
  index: number,
): Layout {
  const from = locate(layout, id);
  if (!from) return layout;
  const source = layout.columns[from.column];
  const frees = source.panes.length === 1 && source.panes[0].tabs.length === 1;
  // A panel alone in its column only changes places; nothing is split.
  if (!frees && layout.columns.length >= MAX_COLUMNS) return layout;
  const taken = without(layout, id)!;
  let columns = taken.columns;
  let width = source.width;
  if (!frees) {
    const widest = columns.reduce(
      (best, c, i) => (c.width > columns[best].width ? i : best),
      0,
    );
    width = Math.floor(columns[widest].width / 2);
    if (width < MIN_WIDTH) return layout;
    columns = columns.map((c, i) =>
      i === widest ? { ...c, width: c.width - width } : c,
    );
  }
  const at = Math.max(0, Math.min(index, columns.length));
  columns = [
    ...columns.slice(0, at),
    { width, panes: [pane([id])] },
    ...columns.slice(at),
  ];
  return normalize({ ...taken, columns });
}

/** Where a dragged tab lands on a pane: among its tabs, or on one of its edges. */
export type DropSpot = "tabs" | "left" | "right" | "top" | "bottom";

export function dropTab(
  layout: Layout,
  id: PanelId,
  target: Place,
  spot: DropSpot,
): Layout {
  const from = locate(layout, id);
  const targetPane = layout.columns[target.column]?.panes[target.pane];
  if (!from || !targetPane) return layout;
  const same = from.column === target.column && from.pane === target.pane;
  const alone = layout.columns[from.column].panes[from.pane].tabs.length === 1;
  switch (spot) {
    case "tabs":
      return joinPane(layout, id, target);
    case "top":
    case "bottom": {
      // Splitting a pane with its only tab would leave it where it was.
      if (same && alone) return layout;
      return splitRow(
        layout,
        id,
        target.column,
        target.pane + (spot === "bottom" ? 1 : 0),
      );
    }
    case "left":
    case "right":
      return splitColumn(
        layout,
        id,
        target.column + (spot === "right" ? 1 : 0),
      );
  }
}

export type Direction = "left" | "right" | "up" | "down";

/**
 * Keyboard move. Towards another pane, the panel joins it as a tab. Past the
 * last pane or column, a panel that shares its pane or column splits off into
 * a new one; a panel already alone there stays put.
 */
export function movePanel(
  layout: Layout,
  id: PanelId,
  direction: Direction,
): Layout {
  const at = locate(layout, id);
  if (!at) return layout;
  const column = layout.columns[at.column];
  const alone = column.panes[at.pane].tabs.length === 1;
  if (direction === "up" || direction === "down") {
    const target = at.pane + (direction === "up" ? -1 : 1);
    if (target >= 0 && target < column.panes.length)
      return joinPane(layout, id, { column: at.column, pane: target });
    if (alone) return layout;
    return splitRow(
      layout,
      id,
      at.column,
      target < 0 ? 0 : column.panes.length,
    );
  }
  const target = at.column + (direction === "left" ? -1 : 1);
  if (target >= 0 && target < layout.columns.length) {
    const panes = layout.columns[target].panes;
    return joinPane(layout, id, {
      column: target,
      pane: Math.min(at.pane, panes.length - 1),
    });
  }
  if (alone && column.panes.length === 1) return layout;
  return splitColumn(layout, id, target < 0 ? 0 : layout.columns.length);
}

/** Keyboard resize: left and right change the column's width, up and down the pane's height. */
export function resizePanel(
  layout: Layout,
  id: PanelId,
  direction: Direction,
): Layout {
  const at = locate(layout, id);
  if (!at) return layout;
  if (direction === "up" || direction === "down") {
    const step = direction === "down" ? 1 : -1;
    const height = layout.columns[at.column].panes[at.pane].height + step;
    if (height < MIN_HEIGHT || height > MAX_HEIGHT) return layout;
    return mapPane(layout, at, (p) => ({ ...p, height }));
  }
  return setColumnWidth(
    layout,
    at.column,
    layout.columns[at.column].width + (direction === "right" ? 1 : -1),
  );
}

/**
 * Sets one column's width and takes the difference from its neighbour on the
 * right (or the left, for the last column), within the limits.
 */
export function setColumnWidth(
  layout: Layout,
  column: number,
  width: number,
): Layout {
  const columns = layout.columns;
  if (columns.length < 2 || !columns[column]) return layout;
  const neighbour = column === columns.length - 1 ? column - 1 : column + 1;
  const pool = columns[column].width + columns[neighbour].width;
  const next = Math.max(MIN_WIDTH, Math.min(pool - MIN_WIDTH, width));
  if (next === columns[column].width) return layout;
  return {
    ...layout,
    columns: columns.map((c, i) =>
      i === column
        ? { ...c, width: next }
        : i === neighbour
          ? { ...c, width: pool - next }
          : c,
    ),
  };
}

/**
 * Drag resize between two stacked panes: the pane at `index` gets `height`
 * and the one below it gets the rest of the pair's total, within the limits.
 */
export function setSplit(
  layout: Layout,
  column: number,
  index: number,
  height: number,
): Layout {
  const panes = layout.columns[column]?.panes;
  if (!panes || index < 0 || index >= panes.length - 1) return layout;
  const pool = panes[index].height + panes[index + 1].height;
  const top = Math.max(
    MIN_HEIGHT,
    Math.min(MAX_HEIGHT, pool - MIN_HEIGHT, Math.round(height)),
  );
  const bottom = pool - top;
  if (bottom > MAX_HEIGHT || top === panes[index].height) return layout;
  return {
    ...layout,
    columns: layout.columns.map((c, i) =>
      i !== column
        ? c
        : {
            ...c,
            panes: c.panes.map((p, j) =>
              j === index
                ? { ...p, height: top }
                : j === index + 1
                  ? { ...p, height: bottom }
                  : p,
            ),
          },
    ),
  };
}

/** Closing the last open panel is refused, so the centre is never empty. */
export function closePanel(layout: Layout, id: PanelId): Layout {
  const taken = without(layout, id);
  if (!taken || openPanels(layout).length <= 1) return layout;
  return normalize({ ...taken, closed: [...layout.closed, id] });
}

/**
 * Opens a closed panel as the front tab of `at`, or of the last pane in the
 * narrowest column. A panel that is already open comes to the front.
 */
export function openPanel(layout: Layout, id: PanelId, at?: Place): Layout {
  if (!layout.closed.includes(id)) return activate(layout, id);
  const narrowest = layout.columns.reduce(
    (best, c, i) => (c.width < layout.columns[best].width ? i : best),
    0,
  );
  const target =
    at && layout.columns[at.column]?.panes[at.pane]
      ? at
      : { column: narrowest, pane: layout.columns[narrowest].panes.length - 1 };
  return mapPane(
    { ...layout, closed: layout.closed.filter((c) => c !== id) },
    target,
    (p) => ({ ...p, tabs: [...p.tabs, id], active: id }),
  );
}

/** The pane next to this one: the one below, else above, else in the next column, else the one before. */
function neighbour(layout: Layout, at: Place): Place | null {
  const panes = layout.columns[at.column].panes;
  if (at.pane + 1 < panes.length)
    return { column: at.column, pane: at.pane + 1 };
  if (at.pane > 0) return { column: at.column, pane: at.pane - 1 };
  if (at.column + 1 < layout.columns.length)
    return { column: at.column + 1, pane: 0 };
  if (at.column > 0) return { column: at.column - 1, pane: 0 };
  return null;
}

/** Swaps the panel's pane with the pane next to it. Sizes stay with the places. */
export function swapPane(layout: Layout, id: PanelId): Layout {
  const at = locate(layout, id);
  const other = at && neighbour(layout, at);
  if (!at || !other) return layout;
  const a = layout.columns[at.column].panes[at.pane];
  const b = layout.columns[other.column].panes[other.pane];
  const swapped = mapPane(layout, at, () => ({ ...b, height: a.height }));
  return mapPane(swapped, other, () => ({ ...a, height: b.height }));
}

/** Undoes a split: the panel's pane folds into the pane next to it, as tabs. */
export function mergePane(layout: Layout, id: PanelId): Layout {
  const at = locate(layout, id);
  const other = at && neighbour(layout, at);
  if (!at || !other) return layout;
  const moving = layout.columns[at.column].panes[at.pane];
  const emptied = mapPane(layout, at, (p) => ({ ...p, tabs: [] }));
  return normalize(
    mapPane(emptied, other, (p) => ({
      ...p,
      tabs: [...p.tabs, ...moving.tabs],
      active: id,
    })),
  );
}

/** Opens, closes or resizes a rail, within its limits. */
export function setRail(
  layout: Layout,
  side: RailSide,
  change: Partial<Rail>,
): Layout {
  const rail = { ...layout[side], ...change };
  rail.width = Math.max(RAIL_MIN, Math.min(RAIL_MAX, Math.round(rail.width)));
  if (rail.open === layout[side].open && rail.width === layout[side].width)
    return layout;
  return { ...layout, [side]: rail };
}

export function setDensity(layout: Layout, density: Density): Layout {
  return { ...layout, density };
}

/** Where a panel is, in words, for the screen-reader announcement after a move. */
export function describePosition(layout: Layout, id: PanelId): string {
  const at = locate(layout, id);
  if (!at) return `${PANEL_LABELS[id]} is closed.`;
  const column = layout.columns[at.column];
  const here = column.panes[at.pane];
  const rows = column.panes.length;
  const row =
    rows > 1 ? `, ${ordinal(at.pane + 1)} of ${rows} panes in it` : "";
  const others = here.tabs.filter((t) => t !== id).map((t) => PANEL_LABELS[t]);
  const tabs =
    others.length > 0 ? `, in tabs with ${others.join(" and ")}` : "";
  return `${PANEL_LABELS[id]}: column ${at.column + 1} of ${layout.columns.length}, ${column.width} of ${GRID_COLUMNS} wide${row}${tabs}.`;
}

function ordinal(n: number): string {
  return ["first", "second", "third", "fourth"][n - 1] ?? `number ${n}`;
}

/**
 * A pin only holds while the inspector is on screen. Phones show it as a sheet
 * and ignore the rail, so a hidden pinned inspector must give way to the next click.
 */
export function pinHolds(
  pinned: boolean,
  shown: { desktop: boolean; rail: boolean; sheet: boolean },
): boolean {
  return pinned && (shown.desktop ? shown.rail : shown.sheet);
}
