import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { FactionCards, FactionTable, NONE_YET } from "@/components/compare/faction-compare";
import { SourceBadge, SourceLegend } from "@/components/source-badge";
import { CostList, SourcedValue } from "@/components/sourced-value";
import { getCurrentPatch } from "@/lib/game-data";
import type { CastleReward, Patch } from "@/lib/game-data/schema";
import { emptyPlan } from "@/lib/game-data/share-state";
import { compareFactions } from "@/lib/planner/compare";
import { PageHeader, PageShell, Panel } from "@/components/panel";
import { encodePlan, PLAN_PARAM } from "@/lib/planner/share-url";

export const metadata: Metadata = { title: "Compare factions" };

const REWARD_LABELS: Record<CastleReward["kind"], string> = {
  itemRarity: "Item rarity",
  huntingGrounds: "Hunting Grounds",
  treasury: "Treasury room",
};

/**
 * A /plan link per faction, with that faction picked. Encoding is async, so
 * it is cached, and the page is still prerendered as static.
 */
async function factionPlanHrefs(patchId: string, factionIds: string[]): Promise<Record<string, string>> {
  "use cache";
  // The links only change with a new deploy, so keep them for as long as Next allows.
  cacheLife("max");
  const entries = await Promise.all(
    factionIds.map(async (factionId) => {
      const param = await encodePlan({ ...emptyPlan(patchId), factionId });
      return [factionId, `/plan?${PLAN_PARAM}=${param}`] as const;
    }),
  );
  return Object.fromEntries(entries);
}

function Rewards({ rewards }: { rewards: CastleReward[] }) {
  if (rewards.length === 0) return <span className="text-muted-foreground">{NONE_YET}</span>;
  return (
    <ul className="flex flex-col gap-1">
      {rewards.map((reward, index) => (
        <li key={index}>
          {REWARD_LABELS[reward.kind]}: <SourcedValue sourced={reward.amount} />
        </li>
      ))}
    </ul>
  );
}

function LeagueRules({ patch }: { patch: Patch }) {
  const { rules } = patch;
  const switchCost = rules.factionSwitch.cost;
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-y-2">
      <dt className="font-medium">Buildings and upgrades per faction</dt>
      <dd className="mb-2 sm:mb-0">
        <SourcedValue sourced={rules.buildingsAndUpgradesPerFaction} />
      </dd>
      <dt className="font-medium">Cost to switch factions</dt>
      <dd className="mb-2 sm:mb-0">
        {switchCost.value === null ? "unknown" : <CostList patch={patch} costs={switchCost.value} />}{" "}
        <SourceBadge source={switchCost.source} sourceRef={switchCost.ref} />
        {switchCost.note ? <span className="text-muted-foreground"> · {switchCost.note}</span> : null}
      </dd>
      <dt className="font-medium">Cooldown after switching</dt>
      <dd className="mb-2 sm:mb-0">
        <SourcedValue sourced={rules.factionSwitch.cooldownHours} unit="hours" />
      </dd>
      <dt className="font-medium">Castle reward for the holder</dt>
      <dd className="mb-2 sm:mb-0">
        <Rewards rewards={rules.castleRewards.filter((r) => r.appliesTo === "holder")} />
      </dd>
      <dt className="font-medium">Castle reward for the rest of the faction</dt>
      <dd className="mb-2 sm:mb-0">
        <Rewards rewards={rules.castleRewards.filter((r) => r.appliesTo === "faction")} />
      </dd>
      {rules.castleRewards.some((r) => r.appliesTo === null) ? (
        <>
          <dt className="font-medium">Castle reward, recipient not announced</dt>
          <dd className="mb-2 sm:mb-0">
            <Rewards rewards={rules.castleRewards.filter((r) => r.appliesTo === null)} />
          </dd>
        </>
      ) : null}
      <dt className="font-medium">Castles get harder to take the more your faction holds</dt>
      <dd>
        <SourcedValue sourced={rules.castleDifficultyScalesWithHoldings} />
      </dd>
    </dl>
  );
}

export default async function ComparePage() {
  const patch = getCurrentPatch();
  const columns = compareFactions(patch);
  const planHrefs = await factionPlanHrefs(
    patch.patch.id,
    patch.factions.map((faction) => faction.id),
  );
  return (
    <PageShell>
      <PageHeader title="Compare factions">
        <p className="text-muted-foreground">
          What the data says about each faction, side by side, from {patch.patch.label}.
          {patch.patch.stage === "preview"
            ? " Most of it is unknown until the league launches."
            : null}
        </p>
        <SourceLegend />
      </PageHeader>

      <Panel title={"The same for every faction"}>
        <LeagueRules patch={patch} />
      </Panel>

      <Panel title={"Each faction"}>
        <FactionTable patch={patch} columns={columns} planHrefs={planHrefs} />
        <FactionCards patch={patch} columns={columns} planHrefs={planHrefs} />
      </Panel>
    </PageShell>
  );
}
