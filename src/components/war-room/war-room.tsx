"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { selectFaction } from "@/lib/game-data/share-state";
import { compareFactions } from "@/lib/planner/compare";
import {
  FactionCards,
  FactionTable,
} from "@/components/compare/faction-compare";
import {
  CounterSections,
  PlanNotices,
  PlanSections,
} from "@/components/plan/plan-editor";
import { SourceLegend } from "@/components/source-badge";
import { usePlanUrl } from "@/components/plan/use-plan-url";
import { roomHash } from "@/lib/war-room/plan-sync";
import {
  closePanel,
  defaultPresetFor,
  describePosition,
  GRID_COLUMNS,
  LAYOUT_KEY,
  locate,
  MAX_HEIGHT,
  MIN_HEIGHT,
  MIN_WIDTH,
  movePanel,
  openPanel,
  PANEL_IDS,
  PANEL_LABELS,
  parseLayout,
  placePanel,
  preset,
  PRESET_IDS,
  PRESET_LABELS,
  resizePanel,
  setColumnWidth,
  setDensity,
  setSplit,
  toggleCollapsed,
  type Direction,
  type Layout,
  type PanelId,
} from "@/lib/war-room/layout";
import { CODEX_SEARCH_ID, CodexPanel } from "./codex-panel";
import { RoomPanel, type DropSpot } from "./room-panel";
import { TotalsStrip } from "./totals-strip";

const DESKTOP = "(min-width: 960px)";
const DRAG_TYPE = "application/x-war-table-panel";
const ARROWS: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
/** The standalone page each panel pops out to; the plan is the room itself. */
const POP_OUT: Partial<Record<PanelId, string>> = {
  counters: "/counters",
  codex: "/codex",
  compare: "/compare",
};

function loadLayout(): Layout {
  try {
    const saved = parseLayout(window.localStorage.getItem(LAYOUT_KEY));
    if (saved) return saved;
  } catch {
    // Storage can be blocked; the room still works, it just won't remember.
  }
  return preset(defaultPresetFor(window.innerWidth, window.innerHeight));
}

function saveLayout(layout: Layout) {
  try {
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // As above: a layout that can't be saved is only forgotten on reload.
  }
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))
  );
}

/** Opens the shortcuts with focus on Close rather than the first link inside. */
function openHelp(dialog: HTMLDialogElement | null) {
  dialog?.showModal();
  dialog?.querySelector<HTMLElement>("[data-close]")?.focus();
}

function isDesktop(): boolean {
  return window.matchMedia(DESKTOP).matches;
}

const SHORTCUTS: [string, string][] = [
  ["/", "Search the Codex"],
  ["1 to 4", "Go to Plan, Counters, Codex or Compare"],
  ["?", "Show these shortcuts"],
  ["Esc", "Close this list, or leave a field"],
  ["Move button, then arrow keys", "Move a panel"],
  ["Move button, then Shift and arrow keys", "Resize a panel"],
  ["Enter in the Codex search", "Add the first match to your army"],
  ["Shift+Enter in the Codex search", "Add the first match as an enemy"],
];

/**
 * The War Room: the plan, counters, Codex and faction compare side by side,
 * in panels you can drag, resize, collapse, close and pop out. The plan
 * stays in the URL as before; the layout is a preference kept in this
 * browser. On a phone the panels become a deck you swipe through.
 */
export function WarRoom() {
  const { view, update, roomId } = usePlanUrl();
  // Only ever rendered in the browser: useSearchParams keeps it out of the static shell.
  const [layout, setLayout] = useState<Layout>(() =>
    typeof window === "undefined" ? preset("plan-focus") : loadLayout(),
  );
  const [announcement, setAnnouncement] = useState("");
  const [dragging, setDragging] = useState<PanelId | null>(null);
  const [drop, setDrop] = useState<{ id: PanelId; spot: DropSpot } | null>(
    null,
  );
  const [active, setActive] = useState<PanelId>("plan");
  const [highlight, setHighlight] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  const focusAfter = useRef<string | null>(null);

  const commit = useCallback((next: Layout, message?: string) => {
    setLayout(next);
    saveLayout(next);
    if (message) setAnnouncement(message);
  }, []);

  // Keep focus on the control that moved, since a moved panel is drawn anew.
  useEffect(() => {
    if (!focusAfter.current) return;
    document.querySelector<HTMLElement>(focusAfter.current)?.focus();
    focusAfter.current = null;
  }, [layout]);

  // Outline every mention of the unit under the pointer, in every panel.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !highlight) return;
    const id = CSS.escape(highlight);
    const linked = root.querySelectorAll(
      `[data-unit="${id}"], [data-pick="${id}"], [data-pick="unit:${id}"]`,
    );
    linked.forEach((el) => el.classList.add("is-linked"));
    return () => linked.forEach((el) => el.classList.remove("is-linked"));
  }, [highlight, view, layout]);

  const showPanel = useCallback(
    (id: PanelId, focus: string) => {
      if (isDesktop()) {
        const next = openPanel(layout, id);
        if (next === layout) document.querySelector<HTMLElement>(focus)?.focus();
        else {
          focusAfter.current = focus;
          commit(next);
        }
      } else {
        document
          .querySelector(`[data-panel="${id}"]`)
          ?.scrollIntoView({ inline: "start", block: "nearest" });
        document
          .querySelector<HTMLElement>(focus)
          ?.focus({ preventScroll: true });
      }
    },
    [commit, layout],
  );

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        if (isTyping(e.target)) (e.target as HTMLElement).blur();
        setDragging(null);
        setDrop(null);
        return;
      }
      if (isTyping(e.target) || helpRef.current?.open) return;
      if (e.key === "/") {
        e.preventDefault();
        showPanel("codex", `#${CODEX_SEARCH_ID}`);
      } else if (e.key === "?") {
        e.preventDefault();
        openHelp(helpRef.current);
      } else if (/^[1-4]$/.test(e.key)) {
        const id = PANEL_IDS[Number(e.key) - 1];
        e.preventDefault();
        showPanel(id, `#room-${id}-title`);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showPanel]);

  if (!view) {
    return (
      <div className="war-room" data-war-room="">
        <h1 className="font-heading text-xl font-bold tracking-wide">War Room</h1>
        <p className="text-sm text-muted-foreground">Loading the plan…</p>
      </div>
    );
  }
  const { plan, patch, unreadable } = view;
  const props = { plan, patch, update };

  const content: Record<PanelId, React.ReactNode> = {
    plan: <PlanSections {...props} />,
    counters: <CounterSections {...props} />,
    codex: <CodexPanel {...props} />,
    compare: (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          From {patch.patch.label}. Pick a faction here to plan as it.
        </p>
        <FactionTable
          patch={patch}
          columns={compareFactions(patch)}
          onPick={(id) => update(selectFaction(patch, plan, id))}
          pickedId={plan.factionId}
        />
        <FactionCards
          patch={patch}
          columns={compareFactions(patch)}
          onPick={(id) => update(selectFaction(patch, plan, id))}
          pickedId={plan.factionId}
        />
      </div>
    ),
  };

  // Dragging a panel by its header onto another panel's top, bottom or outer edge.
  const spotFor = (e: DragEvent<HTMLElement>, target: PanelId): DropSpot => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const at = locate(layout, target);
    if (at && x < 0.2 && at.column === 0) return "left";
    if (at && x > 0.8 && at.column === layout.columns.length - 1)
      return "right";
    return e.clientY - rect.top < rect.height / 2 ? "before" : "after";
  };

  const dropOn = (moving: PanelId, target: PanelId, spot: DropSpot): Layout => {
    const at = locate(layout, target);
    const from = locate(layout, moving);
    if (!at || !from || moving === target) return layout;
    if (spot === "left") return placePanel(layout, moving, -1, 0);
    if (spot === "right")
      return placePanel(layout, moving, layout.columns.length, 0);
    let index = at.index + (spot === "after" ? 1 : 0);
    if (from.column === at.column && from.index < at.index) index -= 1;
    return placePanel(layout, moving, at.column, index);
  };

  const panelHandlers = (id: PanelId) => ({
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.setData(DRAG_TYPE, id);
      e.dataTransfer.effectAllowed = "move";
      setDragging(id);
    },
    onDragEnd: () => {
      setDragging(null);
      setDrop(null);
    },
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!dragging || dragging === id) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const spot = spotFor(e, id);
      if (drop?.id !== id || drop.spot !== spot) setDrop({ id, spot });
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!dragging || dragging === id) return;
      e.preventDefault();
      const next = dropOn(dragging, id, spotFor(e, id));
      commit(next, describePosition(next, dragging));
      setDragging(null);
      setDrop(null);
    },
    onMoveKey: (e: KeyboardEvent<HTMLButtonElement>) => {
      const direction = ARROWS[e.key];
      if (!direction) return;
      e.preventDefault();
      const next = e.shiftKey
        ? resizePanel(layout, id, direction)
        : movePanel(layout, id, direction);
      focusAfter.current = `[data-move="${id}"]`;
      commit(
        next,
        next === layout
          ? `${PANEL_LABELS[id]} can't go further that way.`
          : describePosition(next, id),
      );
    },
    onCollapse: () => commit(toggleCollapsed(layout, id)),
    onClose: () => {
      const next = closePanel(layout, id);
      commit(
        next,
        next === layout
          ? "The last panel stays open."
          : `${PANEL_LABELS[id]} closed. Open it again from the toolbar.`,
      );
    },
    onPopOut: POP_OUT[id]
      ? () => {
          // Counters edits the same plan, so it joins this room and stays in sync.
          const synced = id === "counters";
          const query = synced ? window.location.search : "";
          const hash = synced && roomId ? roomHash(roomId) : "";
          window.open(
            `${POP_OUT[id]}${query}${hash}`,
            `war-table-${id}`,
            "popup,width=760,height=900,noopener",
          );
        }
      : null,
  });

  // Dragging a divider: between columns it trades width, inside a column it trades height.
  const dragDivider = (
    e: React.PointerEvent<HTMLDivElement>,
    onMove: (ev: PointerEvent) => void,
  ) => {
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => onMove(ev);
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  };

  const columnDivider = (column: number) => {
    const width = layout.columns[column].width;
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Width of column ${column + 1}`}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={GRID_COLUMNS - MIN_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        className="war-room-divider war-room-divider-col"
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          commit(
            setColumnWidth(
              layout,
              column,
              width + (e.key === "ArrowRight" ? 1 : -1),
            ),
          );
        }}
        onPointerDown={(e) => {
          const grid = gridRef.current;
          const columnEl = e.currentTarget.previousElementSibling;
          if (!grid || !columnEl) return;
          const left = columnEl.getBoundingClientRect().left;
          const total = grid.getBoundingClientRect().width;
          let current = layout;
          dragDivider(e, (ev) => {
            const next = setColumnWidth(
              current,
              column,
              Math.round(((ev.clientX - left) / total) * GRID_COLUMNS),
            );
            if (next !== current) {
              current = next;
              commit(next);
            }
          });
        }}
      />
    );
  };

  const splitDivider = (column: number, index: number) => {
    const top = layout.columns[column].panels[index];
    const bottom = layout.columns[column].panels[index + 1];
    if (top.collapsed || bottom.collapsed) return null;
    const pool = top.height + bottom.height;
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={`Height of ${PANEL_LABELS[top.id]} against ${PANEL_LABELS[bottom.id]}`}
        aria-valuemin={MIN_HEIGHT}
        aria-valuemax={Math.min(MAX_HEIGHT, pool - MIN_HEIGHT)}
        aria-valuenow={top.height}
        tabIndex={0}
        className="war-room-divider war-room-divider-row"
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          commit(
            setSplit(
              layout,
              column,
              index,
              top.height + (e.key === "ArrowDown" ? 1 : -1),
            ),
          );
        }}
        onPointerDown={(e) => {
          const above = e.currentTarget.previousElementSibling;
          const below = e.currentTarget.nextElementSibling;
          if (!above || !below) return;
          const start = above.getBoundingClientRect().top;
          const span = below.getBoundingClientRect().bottom - start;
          let current = layout;
          dragDivider(e, (ev) => {
            const next = setSplit(
              current,
              column,
              index,
              ((ev.clientY - start) / span) * pool,
            );
            if (next !== current) {
              current = next;
              commit(next);
            }
          });
        }}
      />
    );
  };

  const renderPanel = (
    id: PanelId,
    collapsed: boolean,
    closed: boolean,
    grow: number,
  ) => (
    <RoomPanel
      key={id}
      id={id}
      collapsed={collapsed}
      closed={closed}
      drop={drop?.id === id ? drop.spot : null}
      grow={grow}
      {...panelHandlers(id)}
    >
      {content[id]}
    </RoomPanel>
  );

  const onPointerOver = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest<HTMLElement>(
      "[data-unit], [data-pick]",
    );
    const id =
      el?.dataset.unit ?? el?.dataset.pick?.replace(/^unit:/, "") ?? null;
    const next = id && !id.includes(":") ? id : null;
    if (next !== highlight) setHighlight(next);
  };

  return (
    <div
      ref={rootRef}
      className="war-room"
      data-war-room=""
      data-density={layout.density}
      data-dragging={dragging ?? undefined}
      onPointerOver={onPointerOver}
      onPointerLeave={() => setHighlight(null)}
    >
      <div className="war-room-toolbar">
        <h1 className="font-heading text-xl font-bold tracking-wide">
          War Room
        </h1>

        <nav aria-label="Panels" className="war-room-tabs">
          {PANEL_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-current={active === id ? "true" : undefined}
              onClick={() =>
                document
                  .querySelector(`[data-panel="${id}"]`)
                  ?.scrollIntoView({ inline: "start", block: "nearest" })
              }
            >
              {PANEL_LABELS[id]}
            </button>
          ))}
        </nav>

        <div className="war-room-controls">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Layout</span>
            <select
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              value=""
              onChange={(e) => {
                const id = e.target.value as (typeof PRESET_IDS)[number];
                if (PRESET_IDS.includes(id))
                  commit(
                    preset(id, layout.density),
                    `${PRESET_LABELS[id]} layout.`,
                  );
              }}
            >
              <option value="" disabled>
                Choose…
              </option>
              {PRESET_IDS.map((id) => (
                <option key={id} value={id}>
                  {PRESET_LABELS[id]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="room-chip"
            onClick={() =>
              commit(
                preset(
                  defaultPresetFor(window.innerWidth, window.innerHeight),
                  layout.density,
                ),
                "Layout reset.",
              )
            }
          >
            Reset
          </button>
          <button
            type="button"
            className="room-chip"
            aria-pressed={layout.density === "compact"}
            onClick={() =>
              commit(
                setDensity(
                  layout,
                  layout.density === "compact" ? "comfortable" : "compact",
                ),
              )
            }
          >
            Compact
          </button>
          {layout.closed.map((id) => (
            <button
              key={id}
              type="button"
              className="room-chip"
              onClick={() =>
                commit(openPanel(layout, id), `${PANEL_LABELS[id]} opened.`)
              }
            >
              + {PANEL_LABELS[id]}
            </button>
          ))}
          <button
            type="button"
            className="room-chip"
            onClick={() => openHelp(helpRef.current)}
            aria-haspopup="dialog"
          >
            Shortcuts <kbd className="ms-1 text-muted-foreground">?</kbd>
          </button>
        </div>
      </div>

      <PlanNotices patch={patch} unreadable={unreadable} />

      <div
        ref={gridRef}
        className="war-room-grid"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (isDesktop() || el.clientWidth === 0) return;
          const next = PANEL_IDS[Math.round(el.scrollLeft / el.clientWidth)];
          if (next && next !== active) setActive(next);
        }}
      >
        {layout.columns.map((column, c) => (
          <Fragment key={c}>
            {c > 0 ? columnDivider(c - 1) : null}
            <div
              className="war-room-column"
              style={{ "--grow": column.width } as React.CSSProperties}
            >
              {column.panels.map((slot, i) => (
                <Fragment key={slot.id}>
                  {i > 0 ? splitDivider(c, i - 1) : null}
                  {renderPanel(slot.id, slot.collapsed, false, slot.height)}
                </Fragment>
              ))}
            </div>
          </Fragment>
        ))}
        <div className="war-room-tray">
          {layout.closed.map((id) => renderPanel(id, false, true, 1))}
        </div>
      </div>

      <TotalsStrip plan={plan} patch={patch} />

      <p id="war-room-move-hint" className="sr-only">
        Arrow keys move the panel. Shift and arrow keys resize it.
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <dialog
        ref={helpRef}
        aria-labelledby="war-room-help-title"
        className="war-room-help panel"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <h2
          id="war-room-help-title"
          className="font-heading text-lg font-bold text-primary"
        >
          Shortcuts
        </h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {SHORTCUTS.map(([keys, what]) => (
            <Fragment key={keys}>
              <dt>
                <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                  {keys}
                </kbd>
              </dt>
              <dd>{what}</dd>
            </Fragment>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          Drag a panel by its header onto another panel to move it; drop on the
          outer edge for a new column. Drag the lines between panels to resize.
          Your layout is kept in this browser only.
        </p>
        <div className="mt-3 text-sm">
          <SourceLegend />
        </div>
        <form method="dialog" className="mt-4">
          <button type="submit" className="room-chip" data-close>
            Close
          </button>
        </form>
      </dialog>
    </div>
  );
}
