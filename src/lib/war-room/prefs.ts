import { z } from "zod";

/**
 * Small things the War Room remembers about this browser besides the layout:
 * whether the welcome has been seen, and the tip line. Like the layout it is
 * a preference in localStorage, read back through a schema and replaced by
 * the defaults when it doesn't parse. Nothing here identifies anyone.
 */

export const PREFS_KEY = "war-table:war-room:prefs:v1";

export const Prefs = z.object({
  version: z.literal(1),
  /** The first-visit welcome has been closed. */
  welcomed: z.boolean(),
  /** The tip line was closed with its x. */
  tipsOff: z.boolean(),
  /** Visits to the War Room, capped; it only picks which tip shows. */
  visits: z.number().int().min(0).max(1000),
});
export type Prefs = z.infer<typeof Prefs>;

export const DEFAULT_PREFS: Prefs = {
  version: 1,
  welcomed: false,
  tipsOff: false,
  visits: 0,
};

export function parsePrefs(raw: string | null): Prefs {
  if (raw === null) return DEFAULT_PREFS;
  try {
    const result = Prefs.safeParse(JSON.parse(raw));
    return result.success ? result.data : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export const TIPS = [
  "Press Ctrl+K to find any unit, class or faction.",
  "Click a unit anywhere to see it in the inspector on the right.",
  "Drag a tab onto another pane's edge to split it.",
  "Press 1 to 4 to jump to Plan, Counters, Codex or Compare.",
] as const;

/** Tips show on the first few visits only. */
export const TIP_VISITS = 8;

/** The tip for this visit, or null once tips are closed or the early visits are over. */
export function tipFor(prefs: Prefs): string | null {
  if (prefs.tipsOff || prefs.visits >= TIP_VISITS) return null;
  return TIPS[prefs.visits % TIPS.length];
}

/** Counts a visit, so the next one shows the next tip. */
export function countVisit(prefs: Prefs): Prefs {
  return { ...prefs, visits: Math.min(1000, prefs.visits + 1) };
}

/**
 * The welcome shows once, and only over an empty plan: someone who opened a
 * shared plan came to read it, not to start one.
 */
export function shouldWelcome(prefs: Prefs, planIsEmpty: boolean): boolean {
  return !prefs.welcomed && planIsEmpty;
}
