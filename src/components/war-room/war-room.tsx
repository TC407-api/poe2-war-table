"use client";

import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { usePathname } from "next/navigation";
import { selectFaction } from "@/lib/game-data/share-state";
import { compareFactions } from "@/lib/planner/compare";
import { PLAN_PARAM } from "@/lib/planner/share-url";
import {
  FactionCards,
  FactionTable,
} from "@/components/compare/faction-compare";
import {
  CounterSections,
  PlanNotices,
  PlanSections,
} from "@/components/plan/plan-editor";
import {
  isEmptyPlan,
  planToParam,
  usePlanUrl,
} from "@/components/plan/use-plan-url";
import { roomHash } from "@/lib/war-room/plan-sync";
import {
  closePanel,
  defaultLayoutFor,
  describePosition,
  dropTab,
  GRID_COLUMNS,
  LAYOUT_KEY,
  locate,
  MAX_HEIGHT,
  mergePane,
  MIN_HEIGHT,
  MIN_WIDTH,
  movePanel,
  openPanel,
  PANEL_IDS,
  PANEL_LABELS,
  parseLayout,
  pinHolds,
  preset,
  PRESET_LABELS,
  RAIL_MAX,
  RAIL_MIN,
  resizePanel,
  setColumnWidth,
  setDensity,
  setRail,
  setSplit,
  swapPane,
  type Direction,
  type DropSpot,
  type Layout,
  type PanelId,
  type Place,
  type PresetId,
  type RailSide,
} from "@/lib/war-room/layout";
import {
  countVisit,
  parsePrefs,
  PREFS_KEY,
  shouldWelcome,
  tipFor,
  type Prefs,
} from "@/lib/war-room/prefs";
import {
  runEntity,
  type Command,
  type Result,
  type Target,
} from "@/lib/war-room/search";
import { ArmyRail } from "./army-rail";
import { CodexPanel } from "./codex-panel";
import { Inspector } from "./inspector";
import { RoomProvider } from "./room-context";
import type { DialogName } from "./room-dialogs";
import { Icon, PanelBody, RoomPane, type PaneActions } from "./room-pane";
import { StatusBar } from "./status-bar";
import { TotalsStrip } from "./totals-strip";
import { Welcome } from "./welcome";

/** Command search, the welcome and the other dialogs load the first time one opens. */
const RoomDialogs = lazy(() => import("./room-dialogs"));

const DESKTOP = "(min-width: 960px)";
const DRAG_TYPE = "application/x-war-table-panel";
const ARROWS: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
/** The standalone page each panel opens in a new window; the plan is the room itself. */
const POP_OUT: Partial<Record<PanelId, string>> = {
  counters: "/counters",
  codex: "/codex",
  compare: "/compare",
};
const RAIL_LABELS: Record<RailSide, string> = {
  left: "Army summary",
  right: "Inspector",
};

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage can be blocked; the room still works, it just won't remember.
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // As above: what can't be saved is only forgotten on reload.
  }
}

function loadLayout(): Layout {
  return (
    parseLayout(read(LAYOUT_KEY)) ??
    defaultLayoutFor(window.innerWidth, window.innerHeight)
  );
}

/** Reads the preferences and counts this visit, so the next one shows the next tip. */
function loadPrefs(): Prefs {
  const prefs = parsePrefs(read(PREFS_KEY));
  write(PREFS_KEY, countVisit(prefs));
  return prefs;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))
  );
}

function isDesktop(): boolean {
  return window.matchMedia(DESKTOP).matches;
}

const placeKey = (place: Place) => `${place.column}:${place.pane}`;

/**
 * The War Room: an army summary on the left, panes of tabs in the middle and
 * an inspector on the right. Tabs drag between panes and split them; both
 * rails fold away. The plan stays in the URL as before; the layout is a
 * preference kept in this browser. On a phone the panels become a deck you
 * swipe through.
 */
export function WarRoom() {
  const { view, update, roomId } = usePlanUrl();
  const pathname = usePathname();
  // Only ever rendered in the browser: useSearchParams keeps it out of the static shell.
  const [layout, setLayout] = useState<Layout>(() =>
    typeof window === "undefined" ? preset("plan-focus") : loadLayout(),
  );
  const [prefs, setPrefs] = useState<Prefs>(() =>
    typeof window === "undefined" ? parsePrefs(null) : loadPrefs(),
  );
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [selected, setSelected] = useState<Target | null>(null);
  const [pinned, setPinned] = useState(false);
  /** On a phone the inspector is a sheet over the deck; this is whether it is up. */
  const [sheet, setSheet] = useState(false);
  const [maximized, setMaximized] = useState<PanelId | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [dragging, setDragging] = useState<PanelId | null>(null);
  const [drop, setDrop] = useState<{ at: string; spot: DropSpot } | null>(null);
  const [active, setActive] = useState<PanelId>("plan");
  const [highlight, setHighlight] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<string | null>(null);
  /** The layout from before a keyboard move began, which Esc goes back to. */
  const moveStart = useRef<{ id: PanelId; layout: Layout } | null>(null);

  const commit = useCallback((next: Layout, message?: string) => {
    setLayout(next);
    write(LAYOUT_KEY, next);
    if (message) setAnnouncement(message);
  }, []);

  /** A layout change that is not part of a keyboard move, which it ends. */
  const change = useCallback(
    (next: Layout, message?: string) => {
      moveStart.current = null;
      commit(next, message);
    },
    [commit],
  );

  const savePrefs = useCallback((change: Partial<Prefs>) => {
    setPrefs((old) => {
      const next = { ...old, ...change };
      // The visit was already counted when the preferences were read.
      write(PREFS_KEY, countVisit(next));
      return next;
    });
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
  }, [highlight, view, layout, selected]);

  const showPanel = useCallback(
    (id: PanelId) => {
      const focus = `#room-${id}-title`;
      if (isDesktop()) {
        setMaximized((m) => (m && m !== id ? null : m));
        const next = openPanel(layout, id);
        if (next === layout)
          document.querySelector<HTMLElement>(focus)?.focus();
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

  const inspect = useCallback(
    (target: Target) => {
      const shown = { desktop: isDesktop(), rail: layout.right.open, sheet };
      if (pinHolds(pinned, shown))
        return setAnnouncement(
          "The inspector is pinned. Unpin it to see something else.",
        );
      setPinned(false);
      setSelected(target);
      setSheet(true);
      if (isDesktop() && !layout.right.open)
        commit(setRail(layout, "right", { open: true }));
    },
    [commit, layout, pinned, sheet],
  );
  const room = useMemo(() => ({ inspect, selected }), [inspect, selected]);

  const welcome =
    view !== null &&
    !view.unreadable &&
    shouldWelcome(prefs, isEmptyPlan(view.plan));
  const open: DialogName | "welcome" | null =
    dialog ?? (welcome ? "welcome" : null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      // A dialog owns the keyboard while it is open.
      if (open) return;
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        setDialog("search");
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        if (isTyping(e.target)) (e.target as HTMLElement).blur();
        setDragging(null);
        setDrop(null);
        setMaximized(null);
        return;
      }
      if (isTyping(e.target)) return;
      if (e.key === "/") {
        e.preventDefault();
        setDialog("search");
      } else if (e.key === "?") {
        e.preventDefault();
        setDialog("shortcuts");
      } else if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        showPanel(PANEL_IDS[Number(e.key) - 1]);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, showPanel]);

  if (!view) {
    return (
      <div className="war-room" data-war-room="">
        <h1 className="font-heading text-xl font-bold tracking-wide">
          War Room
        </h1>
        <p className="text-sm text-muted-foreground">Loading the plan…</p>
      </div>
    );
  }
  const { plan, patch, unreadable } = view;
  const props = { plan, patch, update };
  const rails = { left: layout.left, right: layout.right };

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

  const applyPreset = (id: PresetId) => {
    setMaximized(null);
    change(preset(id, layout.density, rails), `${PRESET_LABELS[id]} layout.`);
  };
  const resetLayout = () => {
    setMaximized(null);
    change(
      defaultLayoutFor(window.innerWidth, window.innerHeight),
      "Layout reset.",
    );
  };
  const toggleRail = (side: RailSide) => {
    const next = !layout[side].open;
    change(
      setRail(layout, side, { open: next }),
      `${RAIL_LABELS[side]} ${next ? "shown" : "hidden"}.`,
    );
  };
  const toggleDensity = () => {
    const next = layout.density === "compact" ? "comfortable" : "compact";
    change(
      setDensity(layout, next),
      next === "compact" ? "Compact." : "Comfortable.",
    );
  };
  const copyLink = async () => {
    try {
      const param = await planToParam(plan);
      const query = param ? `?${PLAN_PARAM}=${param}` : "";
      await navigator.clipboard.writeText(
        `${window.location.origin}${pathname}${query}`,
      );
      setAnnouncement("Link copied.");
    } catch {
      setAnnouncement(
        "Couldn't copy. Copy the address from your browser instead.",
      );
    }
  };

  const runCommand = (command: Command) => {
    switch (command.do) {
      case "open":
        return showPanel(command.panel);
      case "maximize":
        showPanel(command.panel);
        return setMaximized(command.panel);
      case "preset":
        return applyPreset(command.preset);
      case "reset":
        return resetLayout();
      case "copy-link":
        return void copyLink();
      case "toggle-rail":
        return toggleRail(command.side);
      case "density":
        return toggleDensity();
      case "shortcuts":
        return setDialog("shortcuts");
    }
  };
  /** A unit, class or faction keeps the search open with what happened; a command closes it. */
  const runResult = (result: Result, shift: boolean): string | null => {
    if (result.type === "command") {
      runCommand(result.command);
      return null;
    }
    const outcome = runEntity(patch, plan, result.target, shift);
    if (outcome.plan) update(outcome.plan);
    inspect(result.target);
    return outcome.message;
  };

  const maximizedAt = maximized ? locate(layout, maximized) : null;
  const shown =
    maximizedAt &&
    layout.columns[maximizedAt.column].panes[maximizedAt.pane].active ===
      maximized
      ? maximizedAt
      : null;
  const paneCount = layout.columns.reduce((sum, c) => sum + c.panes.length, 0);

  // Dragging a tab onto a pane: over its tabs it joins them, near an edge it splits the pane.
  const spotFor = (e: DragEvent<HTMLElement>): DropSpot => {
    if ((e.target as Element).closest(".room-pane-bar")) return "tabs";
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (x < 0.2) return "left";
    if (x > 0.8) return "right";
    if (y < 0.35) return "top";
    if (y > 0.7) return "bottom";
    return "tabs";
  };

  const paneActions = (place: Place): PaneActions => ({
    onShow: (id) => change(openPanel(layout, id)),
    onOpen: (id) =>
      change(openPanel(layout, id, place), `${PANEL_LABELS[id]} opened.`),
    onClose: (id) => {
      const next = closePanel(layout, id);
      change(
        next,
        next === layout
          ? "The last panel stays open."
          : `${PANEL_LABELS[id]} closed. Open it again from the toolbar.`,
      );
    },
    onMoveKey: (e: KeyboardEvent<HTMLButtonElement>, id) => {
      const label = PANEL_LABELS[id];
      const moving = moveStart.current?.id === id ? moveStart.current : null;
      if (e.key === "Escape" && moving) {
        e.preventDefault();
        e.stopPropagation();
        moveStart.current = null;
        focusAfter.current = `[data-move="${id}"]`;
        return commit(moving.layout, `${label} put back where it was.`);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        moveStart.current = null;
        return setAnnouncement(
          moving
            ? `${label} dropped. ${describePosition(layout, id)}`
            : "Arrow keys move the panel. Shift and arrow keys resize it.",
        );
      }
      const direction = ARROWS[e.key];
      if (!direction) return;
      e.preventDefault();
      if (!moving) moveStart.current = { id, layout };
      const next = e.shiftKey
        ? resizePanel(layout, id, direction)
        : movePanel(layout, id, direction);
      focusAfter.current = `[data-move="${id}"]`;
      commit(
        next,
        next === layout
          ? `${label} can't go further that way.`
          : describePosition(next, id),
      );
    },
    onMaximize: (id) => {
      focusAfter.current = `[data-maximize="${id}"]`;
      setMaximized((m) => (m === id ? null : id));
      setAnnouncement(
        maximized === id
          ? `${PANEL_LABELS[id]} restored.`
          : `${PANEL_LABELS[id]} maximized. Esc restores.`,
      );
    },
    popOut: (id) =>
      POP_OUT[id]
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
    onSwap: (id) => {
      const next = swapPane(layout, id);
      focusAfter.current = `[data-move="${id}"]`;
      change(next, describePosition(next, id));
    },
    onMerge: (id) => {
      const next = mergePane(layout, id);
      focusAfter.current = `[data-move="${id}"]`;
      change(next, describePosition(next, id));
    },
    onTabDragStart: (e, id) => {
      e.dataTransfer.setData(DRAG_TYPE, id);
      e.dataTransfer.effectAllowed = "move";
      setDragging(id);
    },
    onDragEnd: () => {
      setDragging(null);
      setDrop(null);
    },
    onDragOver: (e) => {
      if (!dragging) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const spot = spotFor(e);
      const at = placeKey(place);
      if (drop?.at !== at || drop.spot !== spot) setDrop({ at, spot });
    },
    onDrop: (e) => {
      if (!dragging) return;
      e.preventDefault();
      const next = dropTab(layout, dragging, place, spotFor(e));
      change(next, describePosition(next, dragging));
      setDragging(null);
      setDrop(null);
    },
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
          change(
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
              change(next);
            }
          });
        }}
      />
    );
  };

  const splitDivider = (column: number, index: number) => {
    const top = layout.columns[column].panes[index];
    const bottom = layout.columns[column].panes[index + 1];
    const pool = top.height + bottom.height;
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={`Height of ${PANEL_LABELS[top.active]} against ${PANEL_LABELS[bottom.active]}`}
        aria-valuemin={MIN_HEIGHT}
        aria-valuemax={Math.min(MAX_HEIGHT, pool - MIN_HEIGHT)}
        aria-valuenow={top.height}
        tabIndex={0}
        className="war-room-divider war-room-divider-row"
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          change(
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
              change(next);
            }
          });
        }}
      />
    );
  };

  /** The line between a rail and the centre: drag it, or use the arrow keys, to resize the rail. */
  const railDivider = (side: RailSide) => {
    const width = layout[side].width;
    const grows = side === "left" ? "ArrowRight" : "ArrowLeft";
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Width of the ${RAIL_LABELS[side].toLowerCase()}`}
        aria-valuemin={RAIL_MIN}
        aria-valuemax={RAIL_MAX}
        aria-valuenow={width}
        tabIndex={0}
        className="war-room-divider war-room-divider-col"
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          change(
            setRail(layout, side, {
              width: width + (e.key === grows ? 1 : -1),
            }),
          );
        }}
        onPointerDown={(e) => {
          const rail =
            side === "left"
              ? e.currentTarget.previousElementSibling
              : e.currentTarget.nextElementSibling;
          if (!rail) return;
          const rect = rail.getBoundingClientRect();
          const rem =
            parseFloat(getComputedStyle(document.documentElement).fontSize) ||
            16;
          let current = layout;
          dragDivider(e, (ev) => {
            const px =
              side === "left"
                ? ev.clientX - rect.left
                : rect.right - ev.clientX;
            const next = setRail(current, side, { width: px / rem });
            if (next !== current) {
              current = next;
              change(next);
            }
          });
        }}
      />
    );
  };

  const onPointerOver = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest<HTMLElement>(
      "[data-unit], [data-pick]",
    );
    const id =
      el?.dataset.unit ?? el?.dataset.pick?.replace(/^unit:/, "") ?? null;
    const next = id && !id.includes(":") ? id : null;
    if (next !== highlight) setHighlight(next);
  };

  const closeInspector = () => {
    setSheet(false);
    if (isDesktop())
      change(setRail(layout, "right", { open: false }), "Inspector hidden.");
  };

  return (
    <RoomProvider value={room}>
      <div
        ref={rootRef}
        className="war-room"
        data-war-room=""
        data-density={layout.density}
        data-dragging={dragging ?? undefined}
        data-max={shown ? "" : undefined}
        data-left={layout.left.open || undefined}
        onPointerOver={onPointerOver}
        onPointerLeave={() => setHighlight(null)}
      >
        <div className="war-room-toolbar">
          <h1 className="font-heading text-xl font-bold tracking-wide">
            War Room
          </h1>

          <div className="war-room-controls">
            <button
              type="button"
              className="room-chip"
              aria-pressed={layout.left.open}
              onClick={() => toggleRail("left")}
            >
              <Icon name="railLeft" />
              <span className="ms-1.5">Army</span>
            </button>
            <button
              type="button"
              className="room-chip room-search-open"
              onClick={() => setDialog("search")}
            >
              <Icon name="search" />
              <span className="ms-1.5">Search</span>
              <kbd className="ms-2 text-xs text-muted-foreground">Ctrl K</kbd>
            </button>
            {layout.closed.map((id) => (
              <button
                key={id}
                type="button"
                className="room-chip"
                onClick={() =>
                  change(openPanel(layout, id), `${PANEL_LABELS[id]} opened.`)
                }
              >
                + {PANEL_LABELS[id]}
              </button>
            ))}
            <button
              type="button"
              className="room-chip"
              onClick={() => setDialog("shortcuts")}
              aria-haspopup="dialog"
            >
              Shortcuts <kbd className="ms-1 text-muted-foreground">?</kbd>
            </button>
            <button
              type="button"
              className="room-chip"
              aria-pressed={layout.right.open}
              onClick={() => toggleRail("right")}
            >
              <span className="me-1.5">Inspector</span>
              <Icon name="railRight" />
            </button>
          </div>
          <button
            type="button"
            className="room-btn war-room-search-phone"
            aria-label="Search units, classes, factions and commands"
            onClick={() => setDialog("search")}
          >
            <Icon name="search" />
          </button>
        </div>

        <PlanNotices patch={patch} unreadable={unreadable} />

        <div className="war-room-main">
          {layout.left.open ? (
            <>
              <aside
                className="war-room-rail panel"
                data-side="left"
                aria-label={RAIL_LABELS.left}
                style={{ "--rail": `${layout.left.width}rem` } as CSSProperties}
              >
                <ArmyRail plan={plan} patch={patch} />
              </aside>
              {railDivider("left")}
            </>
          ) : null}

          <div
            ref={gridRef}
            className="war-room-grid"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (isDesktop() || el.clientWidth === 0) return;
              const next =
                PANEL_IDS[Math.round(el.scrollLeft / el.clientWidth)];
              if (next && next !== active) setActive(next);
            }}
          >
            {layout.columns.map((column, c) => (
              <Fragment key={c}>
                {c > 0 ? columnDivider(c - 1) : null}
                <div
                  className="war-room-column"
                  data-hidden={(shown && shown.column !== c) || undefined}
                  style={{ "--grow": column.width } as CSSProperties}
                >
                  {column.panes.map((pane, p) => {
                    const place = { column: c, pane: p };
                    const here = shown?.column === c && shown.pane === p;
                    return (
                      <Fragment key={p}>
                        {p > 0 ? splitDivider(c, p - 1) : null}
                        <RoomPane
                          pane={pane}
                          grow={pane.height}
                          split={paneCount > 1}
                          closed={layout.closed}
                          maximized={here}
                          hidden={shown !== null && !here}
                          drop={drop?.at === placeKey(place) ? drop.spot : null}
                          content={content}
                          on={paneActions(place)}
                        />
                      </Fragment>
                    );
                  })}
                </div>
              </Fragment>
            ))}
            <div className="war-room-tray">
              {layout.closed.map((id) => (
                <PanelBody key={id} id={id} active={false} closed>
                  {content[id]}
                </PanelBody>
              ))}
            </div>
          </div>

          {layout.right.open || (sheet && selected) ? (
            <>
              {layout.right.open ? railDivider("right") : null}
              <aside
                className="war-room-rail panel"
                data-side="right"
                data-open={layout.right.open || undefined}
                data-sheet={(sheet && selected !== null) || undefined}
                aria-label={RAIL_LABELS.right}
                style={
                  { "--rail": `${layout.right.width}rem` } as CSSProperties
                }
              >
                <Inspector
                  {...props}
                  target={selected}
                  pinned={pinned}
                  onPin={() => setPinned((p) => !p)}
                  onClose={closeInspector}
                />
              </aside>
            </>
          ) : null}
        </div>

        <TotalsStrip plan={plan} patch={patch} />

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

        <StatusBar
          patch={patch}
          layout={layout}
          shared={!isEmptyPlan(plan)}
          tip={tipFor(prefs)}
          onLayouts={() => setDialog("layouts")}
          onDensity={toggleDensity}
          onTipOff={() => savePrefs({ tipsOff: true })}
        />

        <p id="war-room-move-hint" className="sr-only">
          Arrow keys move the panel. Shift and arrow keys resize it. Enter drops
          it, Escape puts it back.
        </p>
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>

        {open === "welcome" ? (
          <Welcome
            patch={patch}
            layout={layout}
            onFaction={(id) => update(selectFaction(patch, plan, id))}
            onPreset={applyPreset}
            onClose={() => savePrefs({ welcomed: true })}
          />
        ) : open ? (
          <Suspense fallback={null}>
            <RoomDialogs
              open={open}
              patch={patch}
              layout={layout}
              // A command can open another dialog; closing the search must not close that one.
              onClose={() => setDialog((d) => (d === open ? null : d))}
              onRun={runResult}
              onPreset={applyPreset}
              onReset={resetLayout}
            />
          </Suspense>
        ) : null}
      </div>
    </RoomProvider>
  );
}
