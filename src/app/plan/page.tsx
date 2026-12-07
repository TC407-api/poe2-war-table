import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanEditor } from "@/components/plan/plan-editor";
import { SourceLegend } from "@/components/source-badge";

export const metadata: Metadata = { title: "Plan" };

export default function PlanPage() {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold">Plan</h1>
        <p className="text-muted-foreground">
          Build an army and a stronghold, see what counters the enemy, and share the plan as a link.
          The plan is stored in the link itself, not on a server.
        </p>
        <SourceLegend />
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading the plan…</p>}>
        <PlanEditor />
      </Suspense>
    </div>
  );
}
