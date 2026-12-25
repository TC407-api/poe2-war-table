import { useEffect, useId, useRef, useState } from "react";
import { EntityGlyph } from "@/components/plan/unit-glyph";
import type { Patch } from "@/lib/game-data/schema";
import {
  matchingPreset,
  PANEL_LABELS,
  preset,
  PRESET_IDS,
  PRESET_LABELS,
  type Layout,
  type PresetId,
} from "@/lib/war-room/layout";
import { planLinkPath } from "@/lib/war-room/paste-link";

/** A layout drawn as a small wireframe: its columns, panes and tab names. */
export function LayoutCards({
  current,
  onPick,
}: {
  current: PresetId | null;
  onPick: (id: PresetId) => void;
}) {
  return (
    <div className="layout-cards">
      {PRESET_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className="layout-card"
          aria-pressed={current === id}
          onClick={() => onPick(id)}
        >
          <span className="layout-wire" aria-hidden="true">
            {preset(id).columns.map((column, c) => (
              <span key={c} style={{ flexGrow: column.width }}>
                {column.panes.map((pane, p) => (
                  <span key={p} style={{ flexGrow: pane.height }}>
                    {pane.tabs.map((tab) => PANEL_LABELS[tab]).join(" · ")}
                  </span>
                ))}
              </span>
            ))}
          </span>
          <span className="text-sm font-medium">{PRESET_LABELS[id]}</span>
        </button>
      ))}
    </div>
  );
}

type Props = {
  patch: Patch;
  layout: Layout;
  onFaction: (id: string) => void;
  onPreset: (id: PresetId) => void;
  onClose: () => void;
};

/**
 * The first-visit welcome: pick a faction, paste a plan link or start empty,
 * and choose a layout. It shows once, Esc skips it, and it never asks who
 * you are. A plain <dialog>, so it comes with the room's first paint.
 */
export function Welcome({
  patch,
  layout,
  onFaction,
  onPreset,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [link, setLink] = useState("");
  const [bad, setBad] = useState(false);
  const titleId = useId();
  const textId = useId();
  const linkId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="room-welcome panel"
      aria-labelledby={titleId}
      aria-describedby={textId}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself, and so does one on its
        // own padding: only a click outside the box closes it.
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        const inside =
          e.clientX >= box.left &&
          e.clientX <= box.right &&
          e.clientY >= box.top &&
          e.clientY <= box.bottom;
        if (!inside) e.currentTarget.close();
      }}
    >
      <h2 id={titleId} className="font-heading text-lg font-bold text-primary">
        Welcome to the War Room
      </h2>
      <p id={textId} className="mt-1 text-sm text-muted-foreground">
        Plan an army, see what counters it, and share it as a link. No account,
        nothing to sign in to.
      </p>
      <div className="mt-4 flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Pick your faction</h3>
          <div className="faction-picker">
            {patch.factions.map((faction) => (
              <div
                key={faction.id}
                className="faction-card"
                data-faction={faction.id}
              >
                <button
                  type="button"
                  className="faction-card-main"
                  onClick={() => {
                    onFaction(faction.id);
                    // The plan is no longer empty, so the welcome unmounts before a close event could fire.
                    onClose();
                  }}
                >
                  <EntityGlyph
                    patch={patch}
                    target={{ kind: "faction", id: faction.id }}
                    className="size-9"
                  />
                  <span className="font-heading font-semibold">
                    {faction.name}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </section>
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const path = planLinkPath(link);
            if (path) {
              onClose();
              window.location.assign(path);
            } else setBad(true);
          }}
        >
          <label htmlFor={linkId} className="text-sm font-medium">
            Paste a plan link
          </label>
          <span className="flex gap-2">
            <input
              id={linkId}
              type="text"
              inputMode="url"
              className="room-search-input flex-1"
              value={link}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={bad || undefined}
              onChange={(e) => {
                setLink(e.target.value);
                setBad(false);
              }}
            />
            <button type="submit" className="room-chip">
              Open
            </button>
          </span>
          <p role="status" className="min-h-5 text-sm">
            {bad ? "That isn't a War Table plan link." : ""}
          </p>
        </form>
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Layout</h3>
          <LayoutCards current={matchingPreset(layout)} onPick={onPreset} />
        </section>
        <div>
          <button
            type="button"
            className="room-chip"
            onClick={() => ref.current?.close()}
          >
            Start empty
          </button>
        </div>
      </div>
    </dialog>
  );
}
