import type { Metadata } from "next";
import { Fragment } from "react";
import { SourceBadge, SourceLegend } from "@/components/source-badge";
import { CostList, SourcedValue } from "@/components/sourced-value";
import { NO_FACTION_LABEL } from "@/components/plan/plan-options";
import { getCurrentPatch } from "@/lib/game-data";
import { entityName } from "@/lib/game-data/format";
import type { Patch, Unit } from "@/lib/game-data/schema";
import { unitAnchor } from "@/lib/site";
import { findStrengths, findWeaknesses, type CounterMatch } from "@/lib/planner/counters";

export const metadata: Metadata = { title: "Codex" };

function MatchList({ matches }: { matches: CounterMatch[] }) {
  if (matches.length === 0) return <>nothing known yet</>;
  return (
    <>
      {matches.map((match, index) => (
        <Fragment key={match.counter.id}>
          {index > 0 ? ", " : null}
          {match.otherName} <SourceBadge source={match.counter.source} sourceRef={match.counter.ref} />
        </Fragment>
      ))}
    </>
  );
}

function ClassList({ patch, unit }: { patch: Patch; unit: Unit }) {
  if (unit.classIds.length === 0) return <>none announced</>;
  return (
    <>
      {unit.classIds.map((id, index) => {
        const unitClass = patch.unitClasses.find((c) => c.id === id);
        return (
          <Fragment key={id}>
            {index > 0 ? ", " : null}
            {unitClass?.name ?? id}{" "}
            {unitClass ? <SourceBadge source={unitClass.source} sourceRef={unitClass.ref} /> : null}
          </Fragment>
        );
      })}
    </>
  );
}

function UnitCard({ patch, unit }: { patch: Patch; unit: Unit }) {
  const [strong] = findStrengths(patch, [unit.id]);
  const [weak] = findWeaknesses(patch, [unit.id]);
  return (
    <li id={unitAnchor(unit.id)} className="flex scroll-mt-4 flex-col gap-1">
      <span>
        <span className="font-medium">{unit.name}</span>{" "}
        <SourceBadge source={unit.source} sourceRef={unit.ref} />
      </span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
        <dt className="text-muted-foreground">Role</dt>
        <dd>
          <SourcedValue sourced={unit.role} />
        </dd>
        <dt className="text-muted-foreground">Classes</dt>
        <dd>
          <ClassList patch={patch} unit={unit} />
        </dd>
        <dt className="text-muted-foreground">Recruit cost</dt>
        <dd>
          <CostList patch={patch} costs={unit.recruitCost} />
        </dd>
        <dt className="text-muted-foreground">Fight cost</dt>
        <dd>
          <CostList patch={patch} costs={unit.fightCost} />
        </dd>
        <dt className="text-muted-foreground">Strong against</dt>
        <dd>
          <MatchList matches={strong.counters} />
        </dd>
        <dt className="text-muted-foreground">Weak against</dt>
        <dd>
          <MatchList matches={weak.counters} />
        </dd>
      </dl>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function CodexPage() {
  const patch = getCurrentPatch();
  const groups = [
    ...patch.factions.map((faction) => ({
      key: faction.id,
      title: faction.name,
      detail: <SourcedValue sourced={faction.strongholdName} />,
      units: patch.units.filter((u) => u.factionId === faction.id),
    })),
    {
      key: "no-faction",
      title: NO_FACTION_LABEL,
      detail: null,
      units: patch.units.filter((u) => u.factionId === null),
    },
  ];

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold">Codex</h1>
        <p className="text-muted-foreground">
          {patch.patch.league} · {patch.patch.label}. Each value shows where it came from.
        </p>
        <SourceLegend />
      </div>

      <Section title="Units by faction">
        {groups.map((group) => (
          <div key={group.key} className="flex flex-col gap-3">
            <h3 className="font-heading text-lg font-medium">{group.title}</h3>
            {group.detail ? <p className="text-sm">Stronghold: {group.detail}</p> : null}
            {group.units.length === 0 ? (
              <p className="text-sm text-muted-foreground">No units announced for this faction yet.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {group.units.map((unit) => (
                  <UnitCard key={unit.id} patch={patch} unit={unit} />
                ))}
              </ul>
            )}
          </div>
        ))}
      </Section>

      <Section title="Unit classes and counters">
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {patch.unitClasses.map((unitClass) => (
            <li key={unitClass.id}>
              <span className="font-medium">{unitClass.name}</span>{" "}
              <SourceBadge source={unitClass.source} sourceRef={unitClass.ref} />
            </li>
          ))}
        </ul>
        {patch.counters.length === 0 ? (
          <p className="text-sm">No known counter yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {patch.counters.map((counter) => (
              <li key={counter.id}>
                <span className="font-medium">{entityName(patch, counter.strong)}</span> is strong
                against <span className="font-medium">{entityName(patch, counter.weak)}</span>{" "}
                <SourceBadge source={counter.source} sourceRef={counter.ref} />
                {counter.note ? <span className="text-muted-foreground"> · {counter.note}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
