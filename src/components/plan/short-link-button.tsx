"use client";

import { ConvexHttpClient } from "convex/browser";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PlanState } from "@/lib/game-data/share-state";
import { PlanTooLargeError } from "@/lib/planner/share-url";
import { REFUSAL_TEXT } from "@/lib/short-links";
import { api } from "../../../convex/_generated/api";
import { planToParam } from "./use-plan-url";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

type Result = { kind: "link"; url: string; copied: boolean } | { kind: "text"; text: string } | null;

const EMPTY_PLAN = "Add something to the plan first.";
const TOO_LARGE = "This plan is too big for a link. Remove some units or buildings, then try again.";
const FAILED = "Couldn't make a short link right now. Copy the long link instead.";

/** Asks Convex for a slug: one HTTP call, made only when the button is tapped. */
async function makeShortLink(plan: PlanState): Promise<Result> {
  let state: string | null;
  try {
    state = await planToParam(plan);
  } catch (error) {
    return { kind: "text", text: error instanceof PlanTooLargeError ? TOO_LARGE : FAILED };
  }
  if (state === null) return { kind: "text", text: EMPTY_PLAN };
  let result;
  try {
    result = await new ConvexHttpClient(convexUrl as string).mutation(api.shortLinks.create, {
      state,
      patchId: plan.patch,
    });
  } catch {
    return { kind: "text", text: FAILED };
  }
  if ("refused" in result) return { kind: "text", text: REFUSAL_TEXT[result.refused] };
  const url = `${window.location.origin}/s/${result.slug}`;
  const copied = await navigator.clipboard.writeText(url).then(
    () => true,
    () => false,
  );
  return { kind: "link", url, copied };
}

/** Short link: shown only where the site has a Convex URL. The long link always works. */
export function ShortLinkButton({ plan }: { plan: PlanState }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  if (!convexUrl) return null;

  const onClick = async () => {
    setBusy(true);
    setResult(await makeShortLink(plan));
    setBusy(false);
  };
  return (
    <>
      <Button type="button" variant="outline" disabled={busy} onClick={onClick}>
        {busy ? "Making short link…" : "Short link"}
      </Button>
      {result ? (
        <p role="status" className="basis-full text-sm break-all">
          {result.kind === "link" ? (
            <>
              {result.copied ? "Short link copied: " : "Short link: "}
              <span className="font-medium select-all">{result.url}</span>
            </>
          ) : (
            <span className="text-muted-foreground">{result.text}</span>
          )}
        </p>
      ) : null}
    </>
  );
}
