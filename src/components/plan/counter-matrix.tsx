"use client";

import { useRoom } from "@/components/war-room/room-context";
import type { Patch } from "@/lib/game-data/schema";
import type { PlanState } from "@/lib/game-data/share-state";
import { CELL_WORDS, counterMatrix, type Cell } from "@/lib/war-room/matrix";

const MARKS: Record<Cell, string> = {
  strong: "M5 14l7-8 7 8M12 6v13",
  weak: "M5 10l7 8 7-8M12 18V5",
  both: "M7 8l-3 3 3 3M4 11h16M17 10l3 3-3 3",
  none: "M7 12h10",
};

/**
 * The counter advice as a grid: your units down the side, the enemies you
 * picked across the top. Each cell has an icon and a word, so colour is
 * never the only cue. While the army is empty the rows are suggestions.
 */
export function CounterMatrix({ patch, plan }: { patch: Patch; plan: PlanState }) {
  const { inspect } = useRoom();
  const matrix = counterMatrix(patch, plan);
  if (matrix.columns.length === 0) return null;
  if (matrix.rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No unit in this data is known to counter these picks yet.
      </p>
    );
  }
  return (
    <div className="matrix-scroll">
      <table className="matrix">
        <caption className="text-left text-xs text-muted-foreground">
          {matrix.suggested
            ? "Units you could field, against each enemy you picked."
            : "Your army against each enemy you picked."}
        </caption>
        <thead>
          <tr>
            <th scope="col">{matrix.suggested ? "Could field" : "Your unit"}</th>
            {matrix.columns.map((column) => (
              <th key={`${column.pick.kind}:${column.pick.id}`} scope="col">
                {column.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.rows.map((row) => (
            <tr key={row.unit.id} data-unit={row.unit.id}>
              <th scope="row">
                {inspect ? (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => inspect({ kind: "unit", id: row.unit.id })}
                  >
                    {row.unit.name}
                  </button>
                ) : (
                  row.unit.name
                )}
              </th>
              {row.cells.map((cell, index) => (
                <td key={index} data-cell={cell}>
                  <span className="matrix-cell">
                    <svg
                      viewBox="0 0 24 24"
                      className="size-3.5 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d={MARKS[cell]} />
                    </svg>
                    {CELL_WORDS[cell]}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
