import type { Metadata } from "next";
import { Suspense } from "react";
import { CounterChart } from "@/components/plan/counter-chart";
import { SourceBadge, SourceLegend } from "@/components/source-badge";
import { getCurrentPatch } from "@/lib/game-data";
import { PageHeader, PageShell, Panel } from "@/components/panel";
import { entityName } from "@/lib/game-data/format";

export const metadata: Metadata = { title: "Counters" };

export default function CountersPage() {
  const patch = getCurrentPatch();
  return (
    <PageShell>
      <PageHeader title="Counters">
        <p className="text-muted-foreground">
          Pick the enemies you face to see what to field against them, and where
          each counter comes from.
        </p>
        <SourceLegend />
      </PageHeader>

      {/* Holds the picker's height so the table below doesn't jump when it renders. */}
      <div className="min-h-[18.5rem] sm:min-h-[14.5rem]">
        <Suspense
          fallback={<p className="text-sm text-muted-foreground">Loading…</p>}
        >
          <CounterChart />
        </Suspense>
      </div>

      <Panel title="Every known counter">
        <p className="text-sm text-muted-foreground">{patch.patch.label}</p>
        {patch.counters.length === 0 ? (
          <p className="text-sm">No known counter yet.</p>
        ) : (
          <>
            <ul className="flex flex-col gap-2 text-sm sm:hidden">
              {patch.counters.map((counter) => (
                <li key={counter.id}>
                  <span className="font-medium">
                    {entityName(patch, counter.strong)}
                  </span>{" "}
                  is strong against{" "}
                  <span className="font-medium">
                    {entityName(patch, counter.weak)}
                  </span>{" "}
                  <SourceBadge
                    source={counter.source}
                    sourceRef={counter.ref}
                  />
                  {counter.note ? (
                    <span className="text-muted-foreground">
                      {" "}
                      · {counter.note}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-left text-sm sm:table">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-4 font-medium">Field</th>
                  <th className="py-2 pr-4 font-medium">Against</th>
                  <th className="py-2 pr-4 font-medium">Source</th>
                  <th className="py-2 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {patch.counters.map((counter) => (
                  <tr key={counter.id} className="border-b">
                    <td className="py-2 pr-4">
                      {entityName(patch, counter.strong)}
                    </td>
                    <td className="py-2 pr-4">
                      {entityName(patch, counter.weak)}
                    </td>
                    <td className="py-2 pr-4">
                      <SourceBadge
                        source={counter.source}
                        sourceRef={counter.ref}
                      />
                    </td>
                    <td className="py-2 text-muted-foreground">
                      {counter.note ?? ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Panel>
    </PageShell>
  );
}
