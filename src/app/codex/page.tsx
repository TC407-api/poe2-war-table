import type { Metadata } from "next";
import { SourcedValue } from "@/components/sourced-value";
import { getCurrentPatch } from "@/lib/game-data";
import { entityName } from "@/lib/game-data/format";

export const metadata: Metadata = { title: "Codex" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function CodexPage() {
  const patch = getCurrentPatch();
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold">Codex</h1>
        <p className="text-muted-foreground">
          {patch.patch.league} · {patch.patch.label}. Each value shows where it came from.
        </p>
      </div>

      <Section title="Factions">
        <ul className="flex flex-col gap-2">
          {patch.factions.map((faction) => (
            <li key={faction.id}>
              <span className="font-medium">{faction.name}</span> ({faction.source}) · Stronghold:{" "}
              <SourcedValue sourced={faction.strongholdName} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Unit classes">
        <ul className="flex flex-col gap-2">
          {patch.unitClasses.map((unitClass) => (
            <li key={unitClass.id}>
              <span className="font-medium">{unitClass.name}</span> ({unitClass.source})
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Units">
        <ul className="flex flex-col gap-4">
          {patch.units.map((unit) => (
            <li key={unit.id} className="flex flex-col gap-1">
              <span>
                <span className="font-medium">{unit.name}</span> ({unit.source})
              </span>
              <span className="text-sm">
                Role: <SourcedValue sourced={unit.role} />
              </span>
              <span className="text-sm">
                Player recruitable: <SourcedValue sourced={unit.playerRecruitable} />
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Counters">
        <ul className="flex flex-col gap-2">
          {patch.counters.map((counter) => (
            <li key={counter.id}>
              <span className="font-medium">{entityName(patch, counter.strong)}</span> is strong against{" "}
              <span className="font-medium">{entityName(patch, counter.weak)}</span> ({counter.source})
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
