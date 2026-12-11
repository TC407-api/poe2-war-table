import type { CSSProperties, DragEvent, KeyboardEvent, ReactNode } from "react";
import { PANEL_LABELS, type PanelId } from "@/lib/war-room/layout";

export type DropSpot = "before" | "after" | "left" | "right";

const ICONS = {
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  chevron: "M6 9l6 6 6-6",
  popout:
    "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  close: "M6 6l12 12M18 6L6 18",
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "grip" ? 3 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

type Props = {
  id: PanelId;
  collapsed: boolean;
  /** Closed panels only show in the phone deck. */
  closed: boolean;
  drop: DropSpot | null;
  /** The panel's share of its column's height. */
  grow: number;
  children: ReactNode;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
  onMoveKey: (e: KeyboardEvent<HTMLButtonElement>) => void;
  onCollapse: () => void;
  onClose: () => void;
  onPopOut: (() => void) | null;
};

/**
 * One War Room panel: a header to drag it by, with buttons to move it from
 * the keyboard, collapse it, pop it out and close it, over a body that
 * scrolls on its own.
 */
export function RoomPanel({
  id,
  collapsed,
  closed,
  drop,
  grow,
  children,
  ...on
}: Props) {
  const label = PANEL_LABELS[id];
  const titleId = `room-${id}-title`;
  const bodyId = `room-${id}-body`;
  return (
    <section
      className="war-room-panel panel"
      data-panel={id}
      data-collapsed={collapsed || undefined}
      data-closed={closed || undefined}
      data-drop={drop ?? undefined}
      aria-labelledby={titleId}
      style={{ "--grow": grow } as CSSProperties}
      onDragOver={on.onDragOver}
      onDrop={on.onDrop}
    >
      <header
        className="war-room-head"
        draggable={!closed}
        onDragStart={on.onDragStart}
        onDragEnd={on.onDragEnd}
      >
        <span
          className="war-room-grip text-muted-foreground"
          aria-hidden="true"
        >
          <Icon name="grip" />
        </span>
        <h2
          id={titleId}
          tabIndex={-1}
          className="font-heading text-base font-bold tracking-wide text-primary outline-none"
        >
          {label}
        </h2>
        <span className="war-room-actions">
          <button
            type="button"
            className="room-btn"
            data-move={id}
            aria-label={`Move ${label}`}
            aria-describedby="war-room-move-hint"
            onKeyDown={on.onMoveKey}
            title="Arrow keys move. Shift and arrow keys resize."
          >
            <Icon name="move" />
          </button>
          <button
            type="button"
            className="room-btn data-[collapsed]:-rotate-90"
            data-collapsed={collapsed || undefined}
            aria-expanded={!collapsed}
            aria-controls={bodyId}
            aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
            onClick={on.onCollapse}
          >
            <Icon name="chevron" />
          </button>
          {on.onPopOut ? (
            <button
              type="button"
              className="room-btn"
              aria-label={`Pop out ${label} in a new window`}
              title="Pop out"
              onClick={on.onPopOut}
            >
              <Icon name="popout" />
            </button>
          ) : null}
          <button
            type="button"
            className="room-btn"
            aria-label={`Close ${label}`}
            title="Close"
            onClick={on.onClose}
          >
            <Icon name="close" />
          </button>
        </span>
      </header>
      <div id={bodyId} className="war-room-body @container">
        {children}
      </div>
    </section>
  );
}
