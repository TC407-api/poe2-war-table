import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { SourceBadge } from "@/components/source-badge";
import { SourcedValue } from "@/components/sourced-value";
import type { Patch } from "@/lib/game-data/schema";
import type { FactionColumn } from "@/lib/planner/compare";
import type { CounterMatch } from "@/lib/planner/counters";
import { unitAnchor } from "@/lib/site";

export const NONE_YET = "none announced yet";

type Item = { key: string; content: ReactNode };

/** A comma-separated list, or "none announced yet" when it is empty. */
function List({ items }: { items: Item[] }) {
  if (items.length === 0) return <span className="text-muted-foreground">{NONE_YET}</span>;
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={item.key}>
          {index > 0 ? ", " : null}
          {item.content}
        </Fragment>
      ))}
    </>
  );
}

function matchItems(matches: CounterMatch[]): Item[] {
  return matches.map((match) => ({
    key: match.counter.id,
    content: (
      <>
        {match.otherName} <SourceBadge source={match.counter.source} sourceRef={match.counter.ref} />
      </>
    ),
  }));
}

function buildingText(patch: Patch, column: FactionColumn): string {
  if (patch.buildings.length + patch.upgrades.length === 0) return NONE_YET;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return `${plural(column.buildings.length, "building")}, ${plural(column.upgrades.length, "upgrade")}`;
}

type Row = { label: string; render: (column: FactionColumn) => ReactNode };

/** The rows, in the order both the table and the cards show them. */
function rows(patch: Patch): Row[] {
  return [
    { label: "Stronghold", render: (c) => <SourcedValue sourced={c.faction.strongholdName} /> },
    {
      label: "Units",
      render: (c) => (
        <List
          items={c.units.map((unit) => ({
            key: unit.id,
            content: (
              <>
                <Link href={`/codex#${unitAnchor(unit.id)}`} className="underline underline-offset-4">
                  {unit.name}
                </Link>{" "}
                <SourceBadge source={unit.source} sourceRef={unit.ref} />
              </>
            ),
          }))}
        />
      ),
    },
    {
      label: "Unit classes",
      render: (c) => (
        <List
          items={c.classes.map((unitClass) => ({
            key: unitClass.id,
            content: (
              <>
                {unitClass.name} <SourceBadge source={unitClass.source} sourceRef={unitClass.ref} />
              </>
            ),
          }))}
        />
      ),
    },
    { label: "Strong against", render: (c) => <List items={matchItems(c.strongAgainst)} /> },
    { label: "Weak against", render: (c) => <List items={matchItems(c.weakAgainst)} /> },
    { label: "Buildings and upgrades", render: (c) => buildingText(patch, c) },
  ];
}

type Props = {
  patch: Patch;
  columns: FactionColumn[];
  /** The /plan link for each faction id, with that faction picked. */
  planHrefs?: Record<string, string>;
  /** In the War Room: pick the faction in the open plan instead of following a link. */
  onPick?: (factionId: string) => void;
  pickedId?: string | null;
};

function PlanAction({ props, column }: { props: Props; column: FactionColumn }) {
  const { id, name } = column.faction;
  if (props.onPick) {
    const picked = props.pickedId === id;
    return (
      <button
        type="button"
        aria-pressed={picked}
        onClick={() => props.onPick?.(id)}
        className="inline-flex min-h-11 items-center underline underline-offset-4 aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:no-underline sm:min-h-0"
      >
        {picked ? `Planning as ${name}` : `Plan as ${name}`}
      </button>
    );
  }
  const href = props.planHrefs?.[id];
  if (!href) return null;
  return (
    <Link href={href} className="inline-flex min-h-11 items-center underline underline-offset-4 sm:min-h-0">
      Plan as {name}
    </Link>
  );
}

function FactionName({ column }: { column: FactionColumn }) {
  const { faction } = column;
  return (
    <>
      {faction.name} <SourceBadge source={faction.source} sourceRef={faction.ref} />
    </>
  );
}

/** Wide screens: a table with the factions as columns. */
export function FactionTable(props: Props) {
  const { patch, columns } = props;
  return (
    <table className="hidden w-full table-fixed text-left text-sm @3xl:table">
      <thead>
        <tr className="border-b">
          <th className="w-40 py-2 pr-4 font-medium">
            <span className="sr-only">Fact</span>
          </th>
          {columns.map((column) => (
            <th key={column.faction.id} className="py-2 pr-4 font-heading text-base font-semibold">
              <FactionName column={column} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows(patch).map((row) => (
          <tr key={row.label} className="border-b align-top">
            <th className="py-2 pr-4 font-medium">{row.label}</th>
            {columns.map((column) => (
              <td key={column.faction.id} className="py-2 pr-4" data-faction={column.faction.id}>
                {row.render(column)}
              </td>
            ))}
          </tr>
        ))}
        <tr className="align-top">
          <th className="py-2 pr-4 font-medium">
            <span className="sr-only">Plan</span>
          </th>
          {columns.map((column) => (
            <td key={column.faction.id} className="py-2 pr-4">
              <PlanAction props={props} column={column} />
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** Phones: one card per faction, with the rows in the same order. */
export function FactionCards(props: Props) {
  const { patch, columns } = props;
  return (
    <ul className="flex flex-col gap-4 @3xl:hidden">
      {columns.map((column) => (
        <li key={column.faction.id} className="panel faction-accent flex flex-col gap-2 p-4" data-faction={column.faction.id}>
          <h3 className="font-heading text-lg font-semibold">
            <FactionName column={column} />
          </h3>
          <dl className="flex flex-col gap-2 text-sm">
            {rows(patch).map((row) => (
              <div key={row.label}>
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd>{row.render(column)}</dd>
              </div>
            ))}
          </dl>
          <PlanAction props={props} column={column} />
        </li>
      ))}
    </ul>
  );
}
