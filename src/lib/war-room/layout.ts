import { z } from "zod";

/**
 * The War Room's layout: columns side by side, each a stack of panels. Columns
 * always fill the window's width and each stack fills its height, so no
 * arrangement can make the page itself scroll. Widths are twelfths of the
 * room; heights are weights within a column. It is a preference saved in
 * localStorage, never part of a plan or a share link.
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
export const LAYOUT_KEY = "war-table:war-room:v1";

const PanelSlot = z.object({
  id: z.enum(PANEL_IDS),
  height: z.number().int().min(MIN_HEIGHT).max(MAX_HEIGHT),
  collapsed: z.boolean(),
});
const Column = z.object({
  width: z.number().int().min(MIN_WIDTH).max(GRID_COLUMNS),
  panels: z.array(PanelSlot).min(1),
});
export const Layout = z.object({
  version: z.literal(1),
  density: z.enum(["compact", "comfortable"]),
  columns: z.array(Column).min(1).max(MAX_COLUMNS),
  closed: z.array(z.enum(PANEL_IDS)),
});
export type Layout = z.infer<typeof Layout>;
export type PanelSlot = z.infer<typeof PanelSlot>;
export type Density = Layout["density"];

/** Every panel exactly once, open or closed, and the widths add up to the room. */
export function isComplete(layout: Layout): boolean {
  const seen = [
    ...layout.columns.flatMap((c) => c.panels.map((p) => p.id)),
    ...layout.closed,
  ];
  const widths = layout.columns.reduce((sum, c) => sum + c.width, 0);
  return (
    seen.length === PANEL_IDS.length &&
    PANEL_IDS.every((id) => seen.includes(id)) &&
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

const slot = (id: PanelId, height = 4): PanelSlot => ({
  id,
  height,
  collapsed: false,
});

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
export function preset(id: PresetId, density: Density = "compact"): Layout {
  const base = { version: 1 as const, density };
  switch (id) {
    case "plan-focus":
      return {
        ...base,
        columns: [
          { width: 7, panels: [slot("plan")] },
          { width: 5, panels: [slot("counters"), slot("codex")] },
        ],
        closed: ["compare"],
      };
    case "scouting":
      return {
        ...base,
        columns: [
          { width: 5, panels: [slot("codex")] },
          { width: 4, panels: [slot("counters")] },
          { width: 3, panels: [slot("plan")] },
        ],
        closed: ["compare"],
      };
    case "side-by-side":
      return {
        ...base,
        columns: [
          { width: 3, panels: [slot("plan")] },
          { width: 3, panels: [slot("counters")] },
          { width: 3, panels: [slot("codex")] },
          { width: 3, panels: [slot("compare")] },
        ],
        closed: [],
      };
    case "tall":
      return {
        ...base,
        columns: [
          { width: 7, panels: [slot("plan", 7), slot("codex", 5)] },
          { width: 5, panels: [slot("counters", 6), slot("compare", 6)] },
        ],
        closed: [],
      };
  }
}

/** The default for a window: stacked when it is taller than it is wide. */
export function defaultPresetFor(width: number, height: number): PresetId {
  return height > width ? "tall" : "plan-focus";
}

export function locate(
  layout: Layout,
  id: PanelId,
): { column: number; index: number } | null {
  for (let column = 0; column < layout.columns.length; column++) {
    const index = layout.columns[column].panels.findIndex((p) => p.id === id);
    if (index >= 0) return { column, index };
  }
  return null;
}

/** Splits `total` twelfths over `count` columns as evenly as whole numbers allow. */
function evenWidths(count: number): number[] {
  const base = Math.floor(GRID_COLUMNS / count);
  return Array.from(
    { length: count },
    (_, i) => base + (i < GRID_COLUMNS % count ? 1 : 0),
  );
}

/** Drops empty columns and makes the widths add up to the room again. */
function normalize(layout: Layout): Layout {
  let columns = layout.columns.filter((c) => c.panels.length > 0);
  const total = columns.reduce((sum, c) => sum + c.width, 0);
  if (columns.length > 0 && total !== GRID_COLUMNS) {
    // Give the difference to the widest column, or spread evenly if that breaks a limit.
    const widest = columns.reduce(
      (best, c, i) => (c.width > columns[best].width ? i : best),
      0,
    );
    const width = columns[widest].width + GRID_COLUMNS - total;
    columns =
      width >= MIN_WIDTH && width <= GRID_COLUMNS
        ? columns.map((c, i) => (i === widest ? { ...c, width } : c))
        : columns.map((c, i) => ({
            ...c,
            width: evenWidths(columns.length)[i],
          }));
  }
  return { ...layout, columns };
}

function without(
  layout: Layout,
  id: PanelId,
): { layout: Layout; slot: PanelSlot } | null {
  const at = locate(layout, id);
  if (!at) return null;
  const slotValue = layout.columns[at.column].panels[at.index];
  const columns = layout.columns.map((c, i) =>
    i === at.column ? { ...c, panels: c.panels.filter((p) => p.id !== id) } : c,
  );
  return { layout: { ...layout, columns }, slot: slotValue };
}

/**
 * Puts a panel at `index` in column `column`. `column` equal to the column
 * count adds a new column at the right; -1 adds one at the left. A new column
 * takes its width from the widest one.
 */
export function placePanel(
  layout: Layout,
  id: PanelId,
  column: number,
  index: number,
): Layout {
  const taken = without(layout, id);
  if (!taken) return layout;
  let { columns } = taken.layout;
  const emptied = columns.findIndex((c) => c.panels.length === 0);
  if (column === -1 || column >= columns.length) {
    if (
      columns.filter((c) => c.panels.length > 0).length >= MAX_COLUMNS &&
      emptied < 0
    )
      return layout;
    const widest = columns.reduce(
      (best, c, i) => (c.width > columns[best].width ? i : best),
      0,
    );
    const half = Math.floor(columns[widest].width / 2);
    if (half < MIN_WIDTH && emptied < 0) return layout;
    const fresh = {
      width: emptied >= 0 ? columns[emptied].width : half,
      panels: [taken.slot],
    };
    columns = columns.map((c, i) =>
      emptied < 0 && i === widest ? { ...c, width: c.width - half } : c,
    );
    columns = column === -1 ? [fresh, ...columns] : [...columns, fresh];
  } else {
    columns = columns.map((c, i) => {
      if (i !== column) return c;
      const panels = [...c.panels];
      panels.splice(Math.max(0, Math.min(index, panels.length)), 0, taken.slot);
      return { ...c, panels };
    });
  }
  return normalize({ ...taken.layout, columns });
}

export type Direction = "left" | "right" | "up" | "down";

/** Keyboard move: up and down within a column, left and right to the next column (or a new one). */
export function movePanel(
  layout: Layout,
  id: PanelId,
  direction: Direction,
): Layout {
  const at = locate(layout, id);
  if (!at) return layout;
  const column = layout.columns[at.column];
  switch (direction) {
    case "up":
      return at.index === 0
        ? layout
        : placePanel(layout, id, at.column, at.index - 1);
    case "down":
      return at.index === column.panels.length - 1
        ? layout
        : placePanel(layout, id, at.column, at.index + 1);
    case "left":
    case "right": {
      const step = direction === "left" ? -1 : 1;
      const target = at.column + step;
      const alone = column.panels.length === 1;
      if (target < 0 || target >= layout.columns.length) {
        // Off the edge: a panel that shares its column splits off into a new one.
        return alone
          ? layout
          : placePanel(layout, id, target < 0 ? -1 : layout.columns.length, 0);
      }
      return placePanel(layout, id, target, at.index);
    }
  }
}

/** Keyboard resize: left and right change the column's width, up and down the panel's height. */
export function resizePanel(
  layout: Layout,
  id: PanelId,
  direction: Direction,
): Layout {
  const at = locate(layout, id);
  if (!at) return layout;
  if (direction === "up" || direction === "down") {
    const step = direction === "down" ? 1 : -1;
    return {
      ...layout,
      columns: layout.columns.map((c, i) =>
        i !== at.column
          ? c
          : {
              ...c,
              panels: c.panels.map((p) =>
                p.id === id
                  ? {
                      ...p,
                      height: Math.max(
                        MIN_HEIGHT,
                        Math.min(MAX_HEIGHT, p.height + step),
                      ),
                    }
                  : p,
              ),
            },
      ),
    };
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

export function toggleCollapsed(layout: Layout, id: PanelId): Layout {
  return {
    ...layout,
    columns: layout.columns.map((c) => ({
      ...c,
      panels: c.panels.map((p) =>
        p.id === id ? { ...p, collapsed: !p.collapsed } : p,
      ),
    })),
  };
}

/** Closing the last open panel is refused, so the room is never empty. */
export function closePanel(layout: Layout, id: PanelId): Layout {
  const open = layout.columns.flatMap((c) => c.panels).length;
  const taken = without(layout, id);
  if (!taken || open <= 1) return layout;
  return normalize({ ...taken.layout, closed: [...layout.closed, id] });
}

/** Reopens a closed panel at the bottom of the narrowest column, or brings an open one back from collapsed. */
export function openPanel(layout: Layout, id: PanelId): Layout {
  if (!layout.closed.includes(id)) {
    const at = locate(layout, id);
    return at && layout.columns[at.column].panels[at.index].collapsed
      ? toggleCollapsed(layout, id)
      : layout;
  }
  const narrowest = layout.columns.reduce(
    (best, c, i) => (c.width < layout.columns[best].width ? i : best),
    0,
  );
  const columns = layout.columns.map((c, i) =>
    i === narrowest ? { ...c, panels: [...c.panels, slot(id)] } : c,
  );
  return { ...layout, columns, closed: layout.closed.filter((c) => c !== id) };
}

/** Where a panel is, in words, for the screen-reader announcement after a move. */
export function describePosition(layout: Layout, id: PanelId): string {
  const at = locate(layout, id);
  if (!at) return `${PANEL_LABELS[id]} is closed.`;
  const column = layout.columns[at.column];
  const rows = column.panels.length;
  const where = rows > 1 ? `, ${ordinal(at.index + 1)} of ${rows} in it` : "";
  return `${PANEL_LABELS[id]}: column ${at.column + 1} of ${layout.columns.length}, ${column.width} of ${GRID_COLUMNS} wide${where}.`;
}

function ordinal(n: number): string {
  return ["first", "second", "third", "fourth"][n - 1] ?? `number ${n}`;
}

/**
 * Drag resize between two stacked panels: the panel at `index` gets `height`
 * and the one below it gets the rest of the pair's total, within the limits.
 */
export function setSplit(layout: Layout, column: number, index: number, height: number): Layout {
  const panels = layout.columns[column]?.panels;
  if (!panels || index < 0 || index >= panels.length - 1) return layout;
  const pool = panels[index].height + panels[index + 1].height;
  const top = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, pool - MIN_HEIGHT, Math.round(height)));
  const bottom = pool - top;
  if (bottom > MAX_HEIGHT || top === panels[index].height) return layout;
  return {
    ...layout,
    columns: layout.columns.map((c, i) =>
      i !== column
        ? c
        : {
            ...c,
            panels: c.panels.map((p, j) =>
              j === index ? { ...p, height: top } : j === index + 1 ? { ...p, height: bottom } : p,
            ),
          },
    ),
  };
}

export function setDensity(layout: Layout, density: Density): Layout {
  return { ...layout, density };
}
