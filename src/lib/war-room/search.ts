import {
  editArmy,
  editEnemy,
  fitsFaction,
} from "@/components/plan/plan-options";
import type { Patch } from "@/lib/game-data/schema";
import { selectFaction, type PlanState } from "@/lib/game-data/share-state";
import {
  PANEL_IDS,
  PANEL_LABELS,
  PRESET_IDS,
  PRESET_LABELS,
  type PanelId,
  type PresetId,
} from "./layout";

/**
 * The War Room's command search: one box over every unit, class and faction
 * in the plan's patch, and over the room's own commands. Matching and what a
 * key does to the plan are worked out here, away from the dialog that shows
 * them, so both can be tested.
 */

/** Something the inspector can show. */
export type Target = { kind: "unit" | "unitClass" | "faction"; id: string };

export type Command =
  | { do: "open"; panel: PanelId }
  | { do: "maximize"; panel: PanelId }
  | { do: "preset"; preset: PresetId }
  | { do: "reset" }
  | { do: "copy-link" }
  | { do: "toggle-rail"; side: "left" | "right" }
  | { do: "density" }
  | { do: "shortcuts" };

export type Result =
  | { type: "entity"; key: string; label: string; hint: string; target: Target }
  | {
      type: "command";
      key: string;
      label: string;
      hint: string;
      command: Command;
    };

const KIND_HINT: Record<Target["kind"], string> = {
  unit: "Unit",
  unitClass: "Class",
  faction: "Faction",
};

function command(label: string, value: Command): Result {
  return {
    type: "command",
    key: `command:${JSON.stringify(value)}`,
    label,
    hint: "Command",
    command: value,
  };
}

export const COMMANDS: Result[] = [
  ...PANEL_IDS.map((panel) =>
    command(`Open ${PANEL_LABELS[panel]}`, { do: "open", panel }),
  ),
  ...PANEL_IDS.map((panel) =>
    command(`Maximize ${PANEL_LABELS[panel]}`, { do: "maximize", panel }),
  ),
  ...PRESET_IDS.map((id) =>
    command(`Switch to ${PRESET_LABELS[id]} layout`, {
      do: "preset",
      preset: id,
    }),
  ),
  command("Reset layout", { do: "reset" }),
  command("Copy share link", { do: "copy-link" }),
  command("Show or hide the army rail", { do: "toggle-rail", side: "left" }),
  command("Show or hide the inspector", { do: "toggle-rail", side: "right" }),
  command("Switch density (Compact or Comfortable)", { do: "density" }),
  command("Show keyboard shortcuts", { do: "shortcuts" }),
];

function entities(patch: Patch): Result[] {
  const factionName = (id: string | null) =>
    patch.factions.find((f) => f.id === id)?.name;
  const className = (id: string) =>
    patch.unitClasses.find((c) => c.id === id)?.name ?? id;
  const entity = (
    kind: Target["kind"],
    id: string,
    label: string,
    more: (string | undefined)[] = [],
  ): Result => ({
    type: "entity",
    key: `${kind}:${id}`,
    label,
    hint: [KIND_HINT[kind], ...more.filter(Boolean)].join(" · "),
    target: { kind, id },
  });
  return [
    ...patch.units.map((u) =>
      entity("unit", u.id, u.name, [
        factionName(u.factionId),
        u.classIds.map(className).join(", ") || undefined,
      ]),
    ),
    ...patch.unitClasses.map((c) => entity("unitClass", c.id, c.name)),
    ...patch.factions.map((f) => entity("faction", f.id, f.name)),
  ];
}

/** 0 for a name that starts with the query, 1 for a word that does, 2 for any other match. */
function rank(result: Result, words: string[]): number {
  const label = result.label.toLowerCase();
  const first = words[0];
  if (label.startsWith(first)) return 0;
  return label.split(/\s+/).some((word) => word.startsWith(first)) ? 1 : 2;
}

/**
 * What matches the words typed: every word must appear in the name or its
 * hint line. Names that start with the query come first, and units, classes
 * and factions come before commands. An empty box lists the commands.
 */
export function searchRoom(patch: Patch, query: string, limit = 12): Result[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return COMMANDS.slice(0, limit);
  return [...entities(patch), ...COMMANDS]
    .filter((result) => {
      const text = `${result.label} ${result.hint}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .map((result, index) => ({ result, index, rank: rank(result, words) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, limit)
    .map(({ result }) => result);
}

export type EntityOutcome = {
  /** The plan after the key, or null when the key only inspects. */
  plan: PlanState | null;
  /** What happened, for the status line. */
  message: string;
};

/**
 * What Enter (or Shift+Enter) does on a unit, class or faction. Enter adds a
 * unit to the army or picks a faction; Shift+Enter adds a unit or class as an
 * enemy. Anything else only opens it in the inspector.
 */
export function runEntity(
  patch: Patch,
  plan: PlanState,
  target: Target,
  shift: boolean,
): EntityOutcome {
  const name =
    {
      unit: patch.units,
      unitClass: patch.unitClasses,
      faction: patch.factions,
    }[target.kind].find((item) => item.id === target.id)?.name ?? target.id;
  const shown = { plan: null, message: `${name} is in the inspector.` };

  if (target.kind === "faction") {
    if (shift || plan.factionId === target.id) return shown;
    return {
      plan: selectFaction(patch, plan, target.id),
      message: `${name} picked as your faction.`,
    };
  }
  if (shift) {
    if (plan.enemy.some((e) => e.kind === target.kind && e.id === target.id))
      return { plan: null, message: `${name} is already an enemy.` };
    return {
      plan: {
        ...plan,
        enemy: editEnemy(plan.enemy, `${target.kind}:${target.id}`, 1),
      },
      message: `${name} added as an enemy.`,
    };
  }
  if (target.kind === "unitClass") return shown;
  const unit = patch.units.find((u) => u.id === target.id);
  if (!unit) return shown;
  if (plan.army.some((a) => a.unitId === unit.id))
    return { plan: null, message: `${name} is already in your army.` };
  if (!fitsFaction(unit, plan.factionId))
    return { plan: null, message: `${name} belongs to another faction.` };
  return {
    plan: { ...plan, army: editArmy(plan.army, unit.id, 1) },
    message: `${name} added to your army.`,
  };
}
