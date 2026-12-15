import { AdviceList } from "@/components/plan/counter-advice";
import { CostTiles } from "@/components/plan/cost-tiles";
import type { Pick } from "@/components/plan/pick-list";
import type { PlanProps } from "@/components/plan/plan-editor";
import {
  armyPicks,
  enemyPicks,
  parseEnemyValue,
} from "@/components/plan/plan-options";
import { EntityGlyph } from "@/components/plan/unit-glyph";
import type { Patch } from "@/lib/game-data/schema";
import { adviseAgainst } from "@/lib/planner/counters";
import { totalArmyCosts } from "@/lib/planner/totals";
import type { Target } from "@/lib/war-room/search";
import { useRoom } from "./room-context";

function Group({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <details className="rail-group" open>
      <summary>
        <span className="font-heading text-sm font-bold tracking-wide text-primary">
          {title}
        </span>
        {count !== undefined ? (
          <span className="rail-count">{count}</span>
        ) : null}
      </summary>
      <div className="rail-group-body">{children}</div>
    </details>
  );
}

function PickRows({
  patch,
  picks,
  resolve,
  empty,
  showCounts,
}: {
  patch: Patch;
  picks: Pick[];
  resolve: (value: string) => Target;
  empty: string;
  showCounts: boolean;
}) {
  const { inspect } = useRoom();
  if (picks.length === 0)
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col gap-1">
      {picks.map((pick) => {
        const target = resolve(pick.value);
        return (
          <li key={pick.value} data-pick={pick.value}>
            <button
              type="button"
              className="rail-row"
              onClick={() => inspect?.(target)}
            >
              <EntityGlyph patch={patch} target={target} className="size-7" />
              <span className="min-w-0 flex-1 truncate text-left">
                {pick.label}
              </span>
              {showCounts ? (
                <span className="stat-number text-sm">×{pick.count}</span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The left rail: what the plan adds up to, always in view, over the army,
 * the enemy and the counter advice. Each group folds away.
 */
export function ArmyRail({ plan, patch }: Omit<PlanProps, "update">) {
  const army = totalArmyCosts(patch, plan.army);
  const troops = plan.army.reduce((sum, a) => sum + a.count, 0);
  const faction = patch.factions.find((f) => f.id === plan.factionId);
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-2" aria-label="Plan totals">
        <div className="flex flex-col gap-1.5">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Army size
          </dt>
          <dd className="flex flex-wrap gap-2">
            <span className="stat-tile">
              <span className="stat-number">
                {troops.toLocaleString("en-US")}
              </span>
              <span className="text-xs text-muted-foreground">
                {troops === 1 ? "troop" : "troops"} · {plan.army.length}{" "}
                {plan.army.length === 1 ? "type" : "types"}
              </span>
            </span>
          </dd>
        </div>
        <CostTiles label="To recruit" total={army.recruit} />
        <CostTiles label="To fight" total={army.fight} />
      </dl>

      <Group title="Your army" count={plan.army.length}>
        <p
          className="mb-1 text-xs text-muted-foreground"
          data-faction={faction?.id}
        >
          {faction ? faction.name : "No faction picked yet"}
        </p>
        <PickRows
          patch={patch}
          picks={armyPicks(patch, plan.army)}
          resolve={(id) => ({ kind: "unit", id })}
          empty="No units yet."
          showCounts
        />
      </Group>
      <Group title="Enemy" count={plan.enemy.length}>
        <PickRows
          patch={patch}
          picks={enemyPicks(patch, plan.enemy)}
          resolve={parseEnemyValue}
          empty="No enemies yet."
          showCounts={false}
        />
      </Group>
      <Group title="Counter advice">
        <div className="text-sm">
          <AdviceList advice={adviseAgainst(patch, plan.enemy)} />
        </div>
      </Group>
    </div>
  );
}
