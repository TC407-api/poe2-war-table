import type { PatchInfo } from "@/lib/game-data/schema";

/**
 * Text that depends on whether the current patch holds preview data or data
 * from the launched game. Each takes the patch, so a test can render both.
 */

const linkClass = "underline underline-offset-4";

type StageProps = { patch: PatchInfo };

/** The note under the home page's opening paragraph. */
export function HomeDataNote({ patch }: StageProps) {
  if (patch.stage === "live") {
    return (
      <p className="text-muted-foreground">
        Each number is labelled with where it came from. Anything that is not
        known yet is shown as unknown.
      </p>
    );
  }
  return (
    <p className="text-muted-foreground">
      The numbers are preview data until the league launches. Anything that has
      not been announced is shown as unknown.
    </p>
  );
}

/** The About page's opening paragraph on where the data comes from. */
export function AboutDataSource({ patch }: StageProps) {
  if (patch.stage === "live") {
    return <p>War Table now holds data from the launched game.</p>;
  }
  return (
    <p>
      Right now War Table holds preview data: what Grinding Gear Games has
      announced about the {patch.league} league, and press coverage of those
      announcements. From patch day the numbers will come from the{" "}
      <a className={linkClass} href="https://github.com/repoe-fork/poe2">
        RePoE
      </a>{" "}
      and{" "}
      <a className={linkClass} href="https://poe2db.tw">
        poe2db
      </a>{" "}
      exports, and from players checking them in the game.
    </p>
  );
}

/** The About page's thanks. Live data names no source the data did not come from. */
export function AboutThanks({ patch }: StageProps) {
  if (patch.stage === "live") {
    return (
      <p>
        Thanks to Grinding Gear Games for the game, and to the people behind the
        pages linked above.
      </p>
    );
  }
  return (
    <p>
      Thanks to Grinding Gear Games for the game, to the writers whose coverage
      is linked above, and to the RePoE and poe2db maintainers for their data
      exports.
    </p>
  );
}
