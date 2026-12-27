"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { patchIndex } from "@/lib/game-data";
import type { Patch } from "@/lib/game-data/schema";
import { selectFaction, type PlanState } from "@/lib/game-data/share-state";
import { adviseAgainst, findWeaknesses } from "@/lib/planner/counters";
import { PLAN_PARAM, PlanTooLargeError } from "@/lib/planner/share-url";
import {
  formatTroopTotal,
  totalArmyCosts,
  totalStrongholdCosts,
  totalTroopsProduced,
} from "@/lib/planner/totals";
import { AdviceList, WeaknessList } from "./counter-advice";
import { CostTiles } from "./cost-tiles";
import { CounterMatrix } from "./counter-matrix";
import { FactionPicker } from "./faction-picker";
import {
  armyGroups,
  armyPicks,
  editArmy,
  editEnemy,
  enemyGroups,
  enemyPicks,
  parseEnemyValue,
} from "./plan-options";
import { TilePicker } from "./tile-picker";
import { ShortLinkButton } from "./short-link-button";
import { StrongholdSection } from "./stronghold-section";
import { planToParam } from "./use-plan-url";

const NO_BUILDING_DATA = "building data arrives with the patch";

/** A titled part of a War Room panel: a heading and its content, without a second frame. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-heading text-base font-semibold text-primary">{title}</h3>
      {children}
    </section>
  );
}

/** Lines shown above a plan: an unreadable link, or a plan pinned to older data. */
export function PlanNotices({ patch, unreadable }: { patch: Patch; unreadable: boolean }) {
  const current = patchIndex.patches.find((p) => p.id === patchIndex.current);
  return (
    <>
      {unreadable ? (
        <p role="alert" className="rounded-md border px-3 py-2 text-sm">
          This link couldn&apos;t be read, so here is an empty plan.
        </p>
      ) : null}
      {patch.patch.id !== patchIndex.current ? (
        <p className="rounded-md border px-3 py-2 text-sm">
          This plan uses older data ({patch.patch.label}). The current data is {current?.label}.
        </p>
      ) : null}
    </>
  );
}

async function planUrl(plan: PlanState, pathname: string): Promise<string> {
  const param = await planToParam(plan);
  const query = param ? `?${PLAN_PARAM}=${param}` : "";
  return `${window.location.origin}${pathname}${query}`;
}

const noSubscription = () => () => {};
const browserCanShare = () => typeof navigator.share === "function";

type ShareStatus = "idle" | "copied" | "failed" | "shareFailed" | "tooLarge";

const STATUS_TEXT: Record<ShareStatus, string | null> = {
  idle: null,
  copied: "Link copied.",
  failed: "Couldn't copy. Copy the address from your browser instead.",
  shareFailed: "Couldn't share. Use Copy link instead.",
  tooLarge: "This plan is too big for a link. Remove some units or buildings, then try again.",
};

/**
 * Copy link, Share where the browser offers it, and Short link where the
 * site has a Convex URL. On a phone the bar stays at the bottom of the
 * screen so it is always in reach.
 */
function ShareBar({ plan }: { plan: PlanState }) {
  const pathname = usePathname();
  const [status, setStatus] = useState<ShareStatus>("idle");
  // navigator.share only exists in the browser: the server render says no, and hydration fixes it.
  const canShare = useSyncExternalStore(noSubscription, browserCanShare, () => false);

  const copy = async () => {
    let url: string;
    try {
      url = await planUrl(plan, pathname);
    } catch (error) {
      return setStatus(error instanceof PlanTooLargeError ? "tooLarge" : "failed");
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };
  const share = async () => {
    let url: string;
    try {
      url = await planUrl(plan, pathname);
    } catch (error) {
      return setStatus(error instanceof PlanTooLargeError ? "tooLarge" : "failed");
    }
    try {
      await navigator.share({ title: "War Table plan", url });
      setStatus("idle");
    } catch (error) {
      // Closing the share sheet is not an error.
      setStatus(error instanceof DOMException && error.name === "AbortError" ? "idle" : "shareFailed");
    }
  };
  return (
    <div className="share-bar sticky bottom-0 -mx-4 flex flex-col gap-2 border-t bg-background px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:p-0">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={copy}>
          Copy link
        </Button>
        {canShare ? (
          <Button type="button" variant="outline" onClick={share}>
            Share
          </Button>
        ) : null}
        {/* A new plan clears the last short link, which was for the old plan. */}
        <ShortLinkButton key={JSON.stringify(plan)} plan={plan} />
      </div>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {STATUS_TEXT[status]}
      </p>
    </div>
  );
}

function Totals({ patch, plan }: { patch: Patch; plan: PlanState }) {
  const army = totalArmyCosts(patch, plan.army);
  const troops = totalTroopsProduced(patch, plan.stronghold);
  const hasBuildingData = patch.buildings.length + patch.upgrades.length > 0;
  return (
    <dl className="flex flex-col gap-3 text-sm">
      <CostTiles label="Army, to recruit" total={army.recruit} />
      <CostTiles label="Army, to fight" total={army.fight} />
      {hasBuildingData ? (
        <CostTiles label="Stronghold" total={totalStrongholdCosts(patch, plan)} />
      ) : null}
      <div className="flex flex-col gap-1.5">
        <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Troops produced
        </dt>
        <dd>
          {hasBuildingData ? (
            troops.length > 0 ? (
              troops.map(formatTroopTotal).join("; ")
            ) : (
              "none"
            )
          ) : (
            <span className="stat-tile stat-unknown">{NO_BUILDING_DATA}</span>
          )}
        </dd>
      </div>
    </dl>
  );
}

export type PlanProps = { plan: PlanState; patch: Patch; update: (plan: PlanState) => void };

/** Faction, army, stronghold, costs and sharing: the War Room's Plan panel. */
export function PlanSections({ plan, patch, update }: PlanProps) {
  return (
    <div className="flex flex-col gap-6">
      <Section title="Faction">
        <FactionPicker
          patch={patch}
          value={plan.factionId}
          onChange={(id) => update(selectFaction(patch, plan, id))}
        />
      </Section>

      <Section title="Your army">
        <TilePicker
          label="Your army"
          patch={patch}
          groups={armyGroups(patch, plan.factionId)}
          picks={armyPicks(patch, plan.army)}
          resolve={(id) => ({ kind: "unit", id })}
          emptyText="No units yet. Click a unit to add it."
          addPhrase="to your army"
          onAdd={(id) => update({ ...plan, army: editArmy(plan.army, id, 1) })}
          onCount={(id, count) => update({ ...plan, army: editArmy(plan.army, id, count) })}
          onRemove={(id) => update({ ...plan, army: editArmy(plan.army, id, null) })}
        />
      </Section>

      <Section title="Stronghold">
        <StrongholdSection patch={patch} plan={plan} onChange={update} />
      </Section>

      <Section title="Costs">
        <Totals patch={patch} plan={plan} />
      </Section>

      <ShareBar plan={plan} />
    </div>
  );
}

/** The enemy picks and what to field against them: the War Room's Counters panel. */
export function CounterSections({ plan, patch, update }: PlanProps) {
  return (
    <div className="flex flex-col gap-6">
      <Section title="The enemy">
        <TilePicker
          label="The enemy"
          patch={patch}
          groups={enemyGroups(patch)}
          picks={enemyPicks(patch, plan.enemy)}
          resolve={parseEnemyValue}
          emptyText="No enemies yet. Click a class or a unit you expect to face."
          addPhrase="as an enemy"
          onAdd={(value) => update({ ...plan, enemy: editEnemy(plan.enemy, value, 1) })}
          onCount={(value, count) => update({ ...plan, enemy: editEnemy(plan.enemy, value, count) })}
          onRemove={(value) => update({ ...plan, enemy: editEnemy(plan.enemy, value, null) })}
        />
      </Section>

      <Section title="Counter advice">
        <CounterMatrix patch={patch} plan={plan} />
        <AdviceList advice={adviseAgainst(patch, plan.enemy)} />
        <WeaknessList matchups={findWeaknesses(patch, plan.army.map((a) => a.unitId))} />
      </Section>
    </div>
  );
}
