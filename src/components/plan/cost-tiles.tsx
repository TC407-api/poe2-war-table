import { EntityIcon } from "@/components/icons/game-icons";
import type { CostTotal } from "@/lib/planner/totals";

/**
 * A cost total as stat tiles: one per resource with a known amount, in big
 * tabular figures. A cost nobody knows yet is a dashed "unknown" tile, never
 * a blank and never a zero.
 */
export function CostTiles({ label, total }: { label: string; total: CostTotal }) {
  const known = total.resources.filter((r) => r.known > 0);
  return (
    <div className="flex flex-col gap-1.5">
      <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="flex flex-wrap gap-2">
        {known.map((r) => (
          <span key={r.resourceId} className="stat-tile" data-resource={r.resourceId}>
            <EntityIcon kind="resources" id={r.resourceId} className="size-4" />
            <span className="stat-number">{r.known.toLocaleString("en-US")}</span>
            <span className="text-xs text-muted-foreground">{r.name}</span>
          </span>
        ))}
        {total.hasUnknown ? (
          <span className="stat-tile stat-unknown">
            {known.length > 0 ? "at least; some costs unknown" : "unknown"}
          </span>
        ) : known.length === 0 ? (
          <span className="stat-tile">nothing</span>
        ) : null}
      </dd>
    </div>
  );
}
