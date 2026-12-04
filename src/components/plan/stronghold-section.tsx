"use client";

import type { Patch } from "@/lib/game-data/schema";
import type { PlanState } from "@/lib/game-data/share-state";
import { fieldClass } from "./pick-list";
import { fitsFaction } from "./plan-options";

type Props = { patch: Patch; plan: PlanState; onChange: (plan: PlanState) => void };

/** Buildings with their levels, and upgrades. Empty until the patch holds building data. */
export function StrongholdSection({ patch, plan, onChange }: Props) {
  const buildings = patch.buildings.filter((b) => fitsFaction(b, plan.factionId));
  const upgrades = patch.upgrades.filter((u) => fitsFaction(u, plan.factionId));
  if (patch.buildings.length === 0 && patch.upgrades.length === 0) {
    return <p className="text-sm text-muted-foreground">Building data arrives with the patch.</p>;
  }

  const setLevel = (buildingId: string, level: number) => {
    const rest = plan.stronghold.filter((s) => s.buildingId !== buildingId);
    onChange({ ...plan, stronghold: level > 0 ? [...rest, { buildingId, level }] : rest });
  };
  const toggleUpgrade = (id: string, on: boolean) => {
    const rest = plan.upgrades.filter((u) => u !== id);
    onChange({ ...plan, upgrades: on ? [...rest, id] : rest });
  };

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2">
        {buildings.map((building) => (
          <li key={building.id}>
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-40 font-medium">{building.name}</span>
              <select
                className={fieldClass}
                value={plan.stronghold.find((s) => s.buildingId === building.id)?.level ?? 0}
                onChange={(e) => setLevel(building.id, Number(e.target.value))}
              >
                <option value={0}>Not built</option>
                {building.levels.map(({ level }) => (
                  <option key={level} value={level}>
                    Level {level}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-2">
        {upgrades.map((upgrade) => (
          <li key={upgrade.id}>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={plan.upgrades.includes(upgrade.id)}
                onChange={(e) => toggleUpgrade(upgrade.id, e.target.checked)}
              />
              {upgrade.name}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
