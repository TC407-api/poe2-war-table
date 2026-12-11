import type { PlanProps } from "@/components/plan/plan-editor";
import { formatCostTotal, totalArmyCosts } from "@/lib/planner/totals";

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** One line of what the plan adds up to, always in view in the War Room. */
export function TotalsStrip({ plan, patch }: Omit<PlanProps, "update">) {
  const army = totalArmyCosts(patch, plan.army);
  const troops = plan.army.reduce((sum, a) => sum + a.count, 0);
  const faction =
    patch.factions.find((f) => f.id === plan.factionId)?.name ?? "No faction";
  const items: [string, string][] = [
    ["Faction", faction],
    ["Army", `${plural(plan.army.length, "unit type")}, ${troops} troops`],
    ["Recruit", formatCostTotal(army.recruit)],
    ["Fight", formatCostTotal(army.fight)],
    ["Enemy", plural(plan.enemy.length, "pick")],
  ];
  return (
    <dl className="war-room-strip" aria-label="Plan totals">
      {items.map(([label, value]) => (
        <div key={label} className="flex min-w-0 items-baseline gap-1.5">
          <dt className="text-xs uppercase tracking-wider text-muted-foreground">
            {label}
          </dt>
          <dd className="truncate font-medium" title={value}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
