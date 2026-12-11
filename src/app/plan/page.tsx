import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanEditor } from "@/components/plan/plan-editor";
import { PageHeader, PageShell } from "@/components/panel";
import { SourceLegend } from "@/components/source-badge";

export const metadata: Metadata = { title: "Plan" };

export default function PlanPage() {
  return (
    <PageShell>
      <PageHeader title="Plan">
        <p className="text-muted-foreground">
          Build an army and a stronghold, see what counters the enemy, and share
          the plan as a link. The plan is stored in the link itself, not on a
          server.
        </p>
        <SourceLegend />
      </PageHeader>
      {/* Holds the empty plan's height so the footer doesn't jump when it renders. */}
      <div className="min-h-[82rem] sm:min-h-[75rem]">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Loading the plan…</p>
          }
        >
          <PlanEditor />
        </Suspense>
      </div>
    </PageShell>
  );
}
