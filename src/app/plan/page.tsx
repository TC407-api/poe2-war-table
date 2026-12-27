import type { Metadata } from "next";
import { Suspense } from "react";
import { WarRoom } from "@/components/war-room/war-room";

export const metadata: Metadata = { title: "Plan" };

export default function PlanPage() {
  return (
    <Suspense
      fallback={
        <div className="war-room" data-war-room="">
          <h1 className="font-heading text-xl font-bold tracking-wide">
            War Room
          </h1>
          {/* Real words in the static shell, so a slow phone reads something before the script runs. */}
          <p className="max-w-prose text-muted-foreground">
            Plan an army, see what counters it, and share it as a link. No
            account, nothing to sign in to. Loading the plan…
          </p>
        </div>
      }
    >
      <WarRoom />
    </Suspense>
  );
}
