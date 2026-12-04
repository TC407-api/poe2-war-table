import { formatSourced, type Showable } from "@/lib/game-data/format";
import type { Sourced } from "@/lib/game-data/schema";

/** A value with its source label as plain text, followed by its note if it has one. */
export function SourcedValue({ sourced }: { sourced: Sourced<Showable> }) {
  return (
    <>
      {formatSourced(sourced)}
      {sourced.note ? <span className="text-muted-foreground"> · {sourced.note}</span> : null}
    </>
  );
}
