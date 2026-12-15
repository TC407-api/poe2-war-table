import { Dialog } from "@base-ui/react/dialog";
import { Fragment, useId, useState, type ReactNode } from "react";
import { SourceLegend } from "@/components/source-badge";
import type { Patch } from "@/lib/game-data/schema";
import { matchingPreset, type Layout, type PresetId } from "@/lib/war-room/layout";
import { searchRoom, type Result } from "@/lib/war-room/search";
import { LayoutCards } from "./welcome";

export type DialogName = "search" | "layouts" | "shortcuts";

const SHORTCUTS: [string, string][] = [
  ["Ctrl+K or /", "Search units, classes, factions and commands"],
  ["1 to 4", "Go to Plan, Counters, Codex or Compare"],
  ["?", "Show these shortcuts"],
  ["Esc", "Close a dialog, restore a maximized pane, or leave a field"],
  ["Move button, then arrow keys", "Move a panel; Enter drops it, Esc puts it back"],
  ["Move button, then Shift and arrow keys", "Resize a panel"],
  ["Enter in search", "Add the unit to your army, or pick the faction"],
  ["Shift+Enter in search", "Add the unit or class as an enemy"],
];

function Shell({
  title,
  description,
  onClose,
  wide = false,
  hideTitle = false,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  wide?: boolean;
  hideTitle?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Backdrop className="room-dialog-backdrop" />
        <Dialog.Popup className="room-dialog panel" data-wide={wide || undefined}>
          <Dialog.Title className={hideTitle ? "sr-only" : "font-heading text-lg font-bold text-primary"}>
            {title}
          </Dialog.Title>
          {description ? (
            <Dialog.Description className={hideTitle ? "sr-only" : "mt-1 text-sm text-muted-foreground"}>
              {description}
            </Dialog.Description>
          ) : null}
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CommandSearch({
  patch,
  onRun,
  onClose,
}: {
  patch: Patch;
  onRun: (result: Result, shift: boolean) => string | null;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState("");
  const listId = useId();
  const results = searchRoom(patch, query);
  const active = Math.min(index, results.length - 1);
  const run = (result: Result | undefined, shift: boolean) => {
    if (!result) return setStatus("Nothing matches.");
    const message = onRun(result, shift);
    if (message === null) onClose();
    else setStatus(message);
  };
  return (
    <Shell title="Search" description="Find a unit, class, faction or command." onClose={onClose} hideTitle>
      <input
        type="search"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
        aria-label="Search units, classes, factions and commands"
        className="room-search-input"
        placeholder="Search units, classes, factions, commands"
        value={query}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setQuery(e.target.value);
          setIndex(0);
          setStatus("");
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (results.length === 0) return;
            const step = e.key === "ArrowDown" ? 1 : -1;
            setIndex((active + step + results.length) % results.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            run(results[active], e.shiftKey);
          }
        }}
      />
      <ul id={listId} role="listbox" aria-label="Results" className="room-search-list">
        {results.map((result, i) => (
          <li
            key={result.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            className="room-search-option"
            onPointerMove={() => (i === active ? undefined : setIndex(i))}
            onClick={(e) => run(result, e.shiftKey)}
          >
            <span className="min-w-0 truncate">{result.label}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{result.hint}</span>
          </li>
        ))}
      </ul>
      {results.length === 0 ? <p className="px-1 py-3 text-sm text-muted-foreground">Nothing matches.</p> : null}
      <p role="status" className="min-h-5 px-1 text-sm text-primary">
        {status}
      </p>
      <p className="room-search-keys">
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> move
        </span>
        <span>
          <kbd>Enter</kbd> add to army or run
        </span>
        <span>
          <kbd>Shift</kbd>+<kbd>Enter</kbd> add as enemy
        </span>
        <span>
          <kbd>Esc</kbd> close
        </span>
      </p>
    </Shell>
  );
}

type Props = {
  open: DialogName;
  patch: Patch;
  layout: Layout;
  onClose: () => void;
  /** Runs a search result; a message keeps the search open, null closes it. */
  onRun: (result: Result, shift: boolean) => string | null;
  onPreset: (id: PresetId) => void;
  onReset: () => void;
};

/**
 * The War Room's dialogs that open on request, in a chunk of their own that
 * loads the first time one does: command search, the layout picker and the
 * shortcuts.
 */
export default function RoomDialogs({ open, patch, layout, onClose, onRun, onPreset, onReset }: Props) {
  if (open === "search") return <CommandSearch patch={patch} onRun={onRun} onClose={onClose} />;
  if (open === "layouts")
    return (
      <Shell title="Layout" description="Pick a layout. Your panels keep what is in them." onClose={onClose} wide>
        <div className="mt-4">
          <LayoutCards
            current={matchingPreset(layout)}
            onPick={(id) => {
              onPreset(id);
              onClose();
            }}
          />
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="room-chip"
            onClick={() => {
              onReset();
              onClose();
            }}
          >
            Reset layout
          </button>
          <Dialog.Close className="room-chip">Close</Dialog.Close>
        </div>
      </Shell>
    );
  return (
    <Shell title="Shortcuts" onClose={onClose}>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {SHORTCUTS.map(([keys, what]) => (
          <Fragment key={keys}>
            <dt>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">{keys}</kbd>
            </dt>
            <dd>{what}</dd>
          </Fragment>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">
        Drag a tab onto another pane to move it there; drop it on a pane&apos;s edge to split. Drag the lines between
        panes and rails to resize. Your layout is kept in this browser only.
      </p>
      <div className="mt-3 text-sm">
        <SourceLegend />
      </div>
      <Dialog.Close className="room-chip mt-4">Close</Dialog.Close>
    </Shell>
  );
}
