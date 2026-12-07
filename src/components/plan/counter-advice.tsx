import { SourceBadge } from "@/components/source-badge";
import type { Advice, CounterMatch, UnitMatchups } from "@/lib/planner/counters";

/** "Knight [Preview] · units: Paladin · note". */
function MatchLine({ match }: { match: CounterMatch }) {
  const units = match.other.kind === "unitClass" ? match.units.map((u) => u.name) : [];
  return (
    <>
      <span className="font-medium">{match.otherName}</span>{" "}
      <SourceBadge source={match.counter.source} sourceRef={match.counter.ref} />
      {units.length > 0 ? <> · units: {units.join(", ")}</> : null}
      {match.counter.note ? <span className="text-muted-foreground"> · {match.counter.note}</span> : null}
    </>
  );
}

/** What to field against each enemy pick, and why. */
export function AdviceList({ advice }: { advice: Advice[] }) {
  if (advice.length === 0) {
    return <p className="text-sm text-muted-foreground">Pick an enemy to see what to field.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {advice.map(({ pick, name, counters }) => (
        <li key={`${pick.kind}:${pick.id}`} className="flex flex-col gap-1">
          <span>
            Against <span className="font-medium">{name}</span>
            {counters.length === 0 ? ": no known counter yet." : ", field:"}
          </span>
          {counters.length > 0 ? (
            <ul className="flex list-disc flex-col gap-1 pl-6 text-sm">
              {counters.map((match) => (
                <li key={match.counter.id}>
                  <MatchLine match={match} />
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** What each army unit is weak against. */
export function WeaknessList({ matchups }: { matchups: UnitMatchups[] }) {
  if (matchups.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {matchups.map(({ unit, counters }) => (
        <li key={unit.id}>
          <span className="font-medium">{unit.name}</span> is weak against:{" "}
          {counters.length === 0
            ? "nothing known yet."
            : counters.map((match, index) => (
                <span key={match.counter.id}>
                  {index > 0 ? "; " : ""}
                  <MatchLine match={match} />
                </span>
              ))}
        </li>
      ))}
    </ul>
  );
}
