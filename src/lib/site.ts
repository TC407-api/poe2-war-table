/** Site-wide text that is not game data. */
export const SITE_NAME = "War Table";

export const SITE_DESCRIPTION =
  "A free, open-source planner for armies and strongholds in Path of Exile 2's Conquerors of Wraeclast league.";

export const DISCLAIMER =
  "War Table is a fan-made tool and is not affiliated with or endorsed by Grinding Gear Games.";

export const REPO_URL = "https://github.com/TC407-api/poe2-war-table";

/** Production address, so share cards get absolute image links. */
export const SITE_URL = "https://poe2-war-table.vercel.app";

export const NAV_LINKS = [
  { href: "/codex", label: "Codex" },
  { href: "/counters", label: "Counters" },
  { href: "/compare", label: "Compare" },
  { href: "/plan", label: "Plan" },
  { href: "/about", label: "About" },
] as const;

/** The anchor of a unit on the codex page, so other pages can link to it. */
export function unitAnchor(unitId: string): string {
  return `unit-${unitId}`;
}
