import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/source-badge";
import { CostList, SourcedValue, StatList } from "@/components/sourced-value";
import { fieldClass } from "@/components/plan/pick-list";
import {
  editArmy,
  editEnemy,
  fitsFaction,
  NO_FACTION_LABEL,
} from "@/components/plan/plan-options";
import type { PlanProps } from "@/components/plan/plan-editor";
import type { Patch, Unit } from "@/lib/game-data/schema";
import { findStrengths, findWeaknesses } from "@/lib/planner/counters";
import { useRoom } from "./room-context";

export const CODEX_SEARCH_ID = "war-room-codex-search";

function factionName(patch: Patch, unit: Unit): string {
  return (
    patch.factions.find((f) => f.id === unit.factionId)?.name ??
    NO_FACTION_LABEL
  );
}

function classNames(patch: Patch, unit: Unit): string[] {
  return unit.classIds.map(
    (id) => patch.unitClasses.find((c) => c.id === id)?.name ?? id,
  );
}

/** Units whose name, faction or class contains every word typed. */
export function searchUnits(patch: Patch, query: string): Unit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return patch.units;
  return patch.units.filter((unit) => {
    const text = [
      unit.name,
      factionName(patch, unit),
      ...classNames(patch, unit),
    ]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

function names(list: { otherName: string }[]): string {
  return list.length === 0
    ? "nothing known yet"
    : list.map((m) => m.otherName).join(", ");
}

/**
 * The Codex inside the War Room: search the plan's own patch, add a unit to
 * the army or the enemy in one tap, and open a unit for its costs and
 * matchups. Enter adds the first match to the army, Shift+Enter as an enemy.
 */
export function CodexPanel({ plan, patch, update }: PlanProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const statusId = useId();
  const { inspect } = useRoom();
  const units = searchUnits(patch, query);
  const inArmy = new Set(plan.army.map((a) => a.unitId));
  const inEnemy = new Set(
    plan.enemy.filter((e) => e.kind === "unit").map((e) => e.id),
  );
  const canArm = (unit: Unit) =>
    !inArmy.has(unit.id) && fitsFaction(unit, plan.factionId);

  const addToArmy = (unit: Unit) => {
    update({ ...plan, army: editArmy(plan.army, unit.id, 1) });
    setStatus(`${unit.name} added to your army.`);
  };
  const addAsEnemy = (unit: Unit) => {
    update({ ...plan, enemy: editEnemy(plan.enemy, `unit:${unit.id}`, 1) });
    setStatus(`${unit.name} added as an enemy.`);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const first = units.find((u) =>
      e.shiftKey ? !inEnemy.has(u.id) : canArm(u),
    );
    if (!first)
      return setStatus(
        units.length === 0
          ? "No unit matches."
          : "Every match is already added.",
      );
    if (e.shiftKey) addAsEnemy(first);
    else addToArmy(first);
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Find a unit, faction or class
        <input
          id={CODEX_SEARCH_ID}
          type="search"
          className={`${fieldClass} w-full`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={statusId}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <p id={statusId} role="status" className="text-xs text-muted-foreground">
        {status ||
          "Enter adds the first match to your army. Shift+Enter adds it as an enemy."}
      </p>
      {units.length === 0 ? (
        <p className="text-sm text-muted-foreground">No unit matches.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {units.map((unit) => {
            const [strong] = findStrengths(patch, [unit.id]);
            const [weak] = findWeaknesses(patch, [unit.id]);
            const classes = classNames(patch, unit);
            return (
              <li
                key={unit.id}
                data-unit={unit.id}
                data-faction={unit.factionId ?? undefined}
                className="codex-row rounded-md border border-border/60 bg-card/40 p-2"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <button
                    type="button"
                    className="link-button font-medium"
                    onClick={() => inspect?.({ kind: "unit", id: unit.id })}
                  >
                    {unit.name}
                  </button>
                  <SourceBadge source={unit.source} sourceRef={unit.ref} />
                  <span className="text-xs text-muted-foreground">
                    {factionName(patch, unit)}
                    {classes.length > 0 ? ` · ${classes.join(", ")}` : ""}
                  </span>
                  <span className="ms-auto flex gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!canArm(unit)}
                      onClick={() => addToArmy(unit)}
                      className="pointer-coarse:min-h-11"
                    >
                      + Army
                      <span className="sr-only">
                        : add {unit.name} to my army
                      </span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={inEnemy.has(unit.id)}
                      onClick={() => addAsEnemy(unit)}
                      className="pointer-coarse:min-h-11"
                    >
                      + Enemy
                      <span className="sr-only">
                        : add {unit.name} as an enemy
                      </span>
                    </Button>
                  </span>
                </div>
                <details className="mt-1 text-sm">
                  <summary className="cursor-pointer text-muted-foreground">
                    Costs and matchups
                  </summary>
                  <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                    <dt className="text-muted-foreground">Role</dt>
                    <dd>
                      <SourcedValue sourced={unit.role} />
                    </dd>
                    <dt className="text-muted-foreground">Stats</dt>
                    <dd>
                      <StatList stats={unit.stats} />
                    </dd>
                    <dt className="text-muted-foreground">Recruit</dt>
                    <dd>
                      <CostList patch={patch} costs={unit.recruitCost} />
                    </dd>
                    <dt className="text-muted-foreground">Fight</dt>
                    <dd>
                      <CostList patch={patch} costs={unit.fightCost} />
                    </dd>
                    <dt className="text-muted-foreground">Strong against</dt>
                    <dd>{names(strong.counters)}</dd>
                    <dt className="text-muted-foreground">Weak against</dt>
                    <dd>{names(weak.counters)}</dd>
                  </dl>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
