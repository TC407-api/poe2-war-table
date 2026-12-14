import { Fragment } from "react";
import { SourceBadge } from "@/components/source-badge";
import { formatValue, type Showable } from "@/lib/game-data/format";
import type { Cost, Patch, Sourced } from "@/lib/game-data/schema";

/**
 * A value with its source badge, followed by its note if it has one. `unit`
 * goes after a known value, as in "8 hours".
 */
export function SourcedValue({ sourced, unit }: { sourced: Sourced<Showable>; unit?: string }) {
  const text = formatValue(sourced.value);
  return (
    <>
      {sourced.value !== null && unit ? `${text} ${unit}` : text}{" "}
      <SourceBadge source={sourced.source} sourceRef={sourced.ref} />
      {sourced.note ? <span className="text-muted-foreground"> · {sourced.note}</span> : null}
    </>
  );
}

/** "Power 4 [Datamined], Life 512 [Datamined]". The stat names come from the patch data. */
export function StatList({ stats }: { stats: Record<string, Sourced<number>> }) {
  const entries = Object.entries(stats);
  if (entries.length === 0) return <>unknown</>;
  return (
    <>
      {entries.map(([name, stat], index) => (
        <Fragment key={name}>
          {index > 0 ? ", " : null}
          {name} <SourcedValue sourced={stat} />
        </Fragment>
      ))}
    </>
  );
}

/** "100 Gold [Preview], ...". An empty cost list means the cost is not known yet. */
export function CostList({ patch, costs }: { patch: Patch; costs: Cost[] }) {
  if (costs.length === 0) return <>unknown</>;
  return (
    <>
      {costs.map((cost, index) => {
        const resource = patch.resources.find((r) => r.id === cost.resourceId);
        return (
          <Fragment key={cost.resourceId}>
            {index > 0 ? ", " : null}
            {formatValue(cost.amount.value)} {resource?.name ?? cost.resourceId}{" "}
            <SourceBadge
              source={cost.amount.source}
              sourceRef={cost.amount.ref}
            />
            {cost.amount.note ? (
              <span className="text-muted-foreground">
                {" "}
                · {cost.amount.note}
              </span>
            ) : null}
          </Fragment>
        );
      })}
    </>
  );
}
