import type { Metadata } from "next";
import { Suspense } from "react";
import { WarRoom } from "@/components/war-room/war-room";

export const metadata: Metadata = { title: "Plan" };

export default function PlanPage() {
  return (
    <Suspense
      fallback={
        <div className="war-room" data-war-room="">
          <h1 className="font-heading text-xl font-bold tracking-wide">War Room</h1>
          <p className="text-sm text-muted-foreground">Loading the plan…</p>
        </div>
      }
    >
      <WarRoom />
    </Suspense>
  );
}
