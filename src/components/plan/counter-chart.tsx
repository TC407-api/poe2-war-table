"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { adviseAgainst } from "@/lib/planner/counters";
import { AdviceList } from "./counter-advice";
import { CounterMatrix } from "./counter-matrix";
import { PlanNotices } from "./plan-editor";
import { editEnemy, enemyGroups, enemyPicks, parseEnemyValue } from "./plan-options";
import { TilePicker } from "./tile-picker";
import { usePlanUrl } from "./use-plan-url";

/**
 * Pick the enemies you face and see what to field. The picks are the enemy
 * part of a plan and live in the same `p` parameter, so "open as a plan"
 * is a link to /plan with the same query.
 */
export function CounterChart() {
  const { view, update } = usePlanUrl();
  const query = useSearchParams().toString();
  if (!view) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const { plan, patch, unreadable } = view;

  return (
    <div className="panel flex flex-col gap-6 p-4 sm:p-6">
      <PlanNotices patch={patch} unreadable={unreadable} />
      {/* A fixed box that scrolls, so the advice under it never jumps as tiles load. */}
      <div className="h-72 overflow-auto pe-1">
        <TilePicker
          label="The enemy"
          patch={patch}
          groups={enemyGroups(patch)}
          picks={enemyPicks(patch, plan.enemy)}
          resolve={parseEnemyValue}
          showCounts={false}
          emptyText="No enemies picked yet. Click a class or a unit you expect to face."
          addPhrase="as an enemy"
        onAdd={(value) => update({ ...plan, enemy: editEnemy(plan.enemy, value, 1) })}
        onCount={(value, count) => update({ ...plan, enemy: editEnemy(plan.enemy, value, count) })}
        onRemove={(value) => update({ ...plan, enemy: editEnemy(plan.enemy, value, null) })}
        />
      </div>
      <CounterMatrix patch={patch} plan={plan} />
      <AdviceList advice={adviseAgainst(patch, plan.enemy)} />
      <Link href={query ? `/plan?${query}` : "/plan"} className="inline-flex min-h-11 w-fit items-center text-sm underline underline-offset-4 sm:min-h-0">
        Open these picks as a plan
      </Link>
    </div>
  );
}
