import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  PANEL_LABELS,
  type DropSpot,
  type Pane,
  type PanelId,
} from "@/lib/war-room/layout";

const ICONS = {
  move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  plus: "M12 5v14M5 12h14",
  maximize: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  restore: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  popout:
    "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  swap: "M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7",
  merge: "M4 6h16v13H4zM4 10h16M10 6v4",
  close: "M6 6l12 12M18 6L6 18",
  railLeft: "M4 5h16v14H4zM9 5v14",
  railRight: "M4 5h16v14H4zM15 5v14",
  pin: "M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
};

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

export type PaneActions = {
  onShow: (id: PanelId) => void;
  onClose: (id: PanelId) => void;
  onOpen: (id: PanelId) => void;
  onMoveKey: (e: KeyboardEvent<HTMLButtonElement>, id: PanelId) => void;
  onMaximize: (id: PanelId) => void;
  /** Null for a panel that has no page of its own to open. */
  popOut: (id: PanelId) => (() => void) | null;
  onSwap: (id: PanelId) => void;
  onMerge: (id: PanelId) => void;
  onTabDragStart: (e: DragEvent<HTMLElement>, id: PanelId) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
};

type Props = {
  pane: Pane;
  /** The pane's share of its column's height. */
  grow: number;
  /** The room has more than one pane, so this one can swap or fold back. */
  split: boolean;
  closed: PanelId[];
  maximized: boolean;
  /** Another pane is maximized over this one. */
  hidden: boolean;
  drop: DropSpot | null;
  content: Record<PanelId, ReactNode>;
  on: PaneActions;
};

/**
 * One panel. Every panel is always in the page, so the phone deck can show
 * all four, but its content is only drawn once the panel has been on screen:
 * a background tab, or a page of the deck not swiped to yet, costs nothing
 * until it is opened. After that it stays, and keeps what was typed in it.
 */
export function PanelBody({
  id,
  active,
  closed = false,
  children,
}: {
  id: PanelId;
  active: boolean;
  closed?: boolean;
  children: ReactNode;
}) {
  const titleId = `room-${id}-title`;
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [seen]);
  return (
    <section
      ref={ref}
      className="war-room-panel"
      data-panel={id}
      data-active={active || undefined}
      data-closed={closed || undefined}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} tabIndex={-1} className="war-room-panel-title">
        {PANEL_LABELS[id]}
      </h2>
      <div className="war-room-body @container">{seen ? children : null}</div>
    </section>
  );
}

/**
 * One pane of the War Room's centre: a strip of tabs to drag, a title bar of
 * tools for the tab in front, and the panels themselves. Only the front tab
 * shows; on a phone the strip is hidden and every panel is a page of the deck.
 */
export function RoomPane({
  pane,
  grow,
  split,
  closed,
  maximized,
  hidden,
  drop,
  content,
  on,
}: Props) {
  const front = pane.active;
  const label = PANEL_LABELS[front];
  const popOut = on.popOut(front);
  return (
    <div
      className="room-pane panel"
      data-pane={front}
      data-drop={drop ?? undefined}
      data-max={maximized || undefined}
      data-hidden={hidden || undefined}
      style={{ "--grow": grow } as CSSProperties}
      onDragOver={on.onDragOver}
      onDrop={on.onDrop}
    >
      <div className="room-pane-bar">
        <div
          className="room-tabs"
          role="group"
          aria-label={`Tabs: ${pane.tabs.map((t) => PANEL_LABELS[t]).join(", ")}`}
        >
          {pane.tabs.map((id) => (
            <span
              key={id}
              className="room-tab"
              data-tab={id}
              data-front={id === front || undefined}
              draggable
              onDragStart={(e) => on.onTabDragStart(e, id)}
              onDragEnd={on.onDragEnd}
            >
              <button
                type="button"
                className="room-tab-main"
                aria-pressed={id === front}
                onClick={() => on.onShow(id)}
              >
                {PANEL_LABELS[id]}
              </button>
              <button
                type="button"
                className="room-tab-close"
                aria-label={`Close ${PANEL_LABELS[id]}`}
                title="Close"
                onClick={() => on.onClose(id)}
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
        </div>
        <span className="room-pane-actions">
          {closed.length > 0 ? (
            <details className="room-add">
              <summary
                className="room-btn"
                aria-label="Open a closed panel here"
                title="Open a panel here"
              >
                <Icon name="plus" />
              </summary>
              <div className="room-add-menu panel">
                {closed.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="room-chip"
                    onClick={(e) => {
                      e.currentTarget
                        .closest("details")
                        ?.removeAttribute("open");
                      on.onOpen(id);
                    }}
                  >
                    {PANEL_LABELS[id]}
                  </button>
                ))}
              </div>
            </details>
          ) : null}
          <button
            type="button"
            className="room-btn"
            data-move={front}
            aria-label={`Move ${label}`}
            aria-describedby="war-room-move-hint"
            title="Arrow keys move. Shift and arrow keys resize. Enter drops, Esc cancels."
            onKeyDown={(e) => on.onMoveKey(e, front)}
          >
            <Icon name="move" />
          </button>
          {split ? (
            <>
              <button
                type="button"
                className="room-btn"
                aria-label={`Swap ${label} with the pane next to it`}
                title="Swap"
                onClick={() => on.onSwap(front)}
              >
                <Icon name="swap" />
              </button>
              <button
                type="button"
                className="room-btn"
                aria-label={`Put ${label} back in tabs with the pane next to it`}
                title="Back to tabs"
                onClick={() => on.onMerge(front)}
              >
                <Icon name="merge" />
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="room-btn"
            data-maximize={front}
            aria-pressed={maximized}
            aria-label={maximized ? `Restore ${label}` : `Maximize ${label}`}
            title={maximized ? "Restore (Esc)" : "Maximize"}
            onClick={() => on.onMaximize(front)}
          >
            <Icon name={maximized ? "restore" : "maximize"} />
          </button>
          {popOut ? (
            <button
              type="button"
              className="room-btn"
              aria-label={`Open ${label} in a new window`}
              title="Open in new window"
              onClick={popOut}
            >
              <Icon name="popout" />
            </button>
          ) : null}
        </span>
      </div>
      {pane.tabs.map((id) => (
        <PanelBody key={id} id={id} active={id === front}>
          {content[id]}
        </PanelBody>
      ))}
    </div>
  );
}
