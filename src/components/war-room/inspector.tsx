import { Button } from "@/components/ui/button";
import { EntityIcon } from "@/components/icons/game-icons";
import type { PlanProps } from "@/components/plan/plan-editor";
import {
  editArmy,
  editEnemy,
  fitsFaction,
} from "@/components/plan/plan-options";
import { EntityGlyph } from "@/components/plan/unit-glyph";
import { SourceBadge } from "@/components/source-badge";
import { CostList, SourcedValue, StatList } from "@/components/sourced-value";
import { selectFaction } from "@/lib/game-data/share-state";
import { inspectTarget } from "@/lib/war-room/inspect";
import type { Target } from "@/lib/war-room/search";
import { Icon } from "./room-pane";
import { useRoom } from "./room-context";

type Props = PlanProps & {
  target: Target | null;
  pinned: boolean;
  onPin: () => void;
  onClose: () => void;
};

function Names({ names }: { names: string[] }) {
  return names.length === 0 ? (
    <span className="text-muted-foreground">nothing known yet</span>
  ) : (
    <>{names.join(", ")}</>
  );
}

/**
 * The right rail: whatever was last clicked, with its classes, matchups and
 * source, and buttons to put it in the plan. Pinned, it stays on one thing.
 */
export function Inspector({
  plan,
  patch,
  update,
  target,
  pinned,
  onPin,
  onClose,
}: Props) {
  const { inspect } = useRoom();
  const found = target ? inspectTarget(patch, target) : null;
  const head = (
    <div className="flex items-center gap-1">
      <h2 className="font-heading text-sm font-bold tracking-wide text-primary">
        Inspector
      </h2>
      <span className="ms-auto flex gap-0.5">
        <button
          type="button"
          className="room-btn"
          aria-pressed={pinned}
          aria-label={
            pinned ? "Unpin the inspector" : "Pin the inspector to this"
          }
          title={pinned ? "Unpin" : "Pin"}
          disabled={!found}
          onClick={onPin}
        >
          <Icon name="pin" />
        </button>
        <button
          type="button"
          className="room-btn"
          aria-label="Close the inspector"
          title="Close"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </span>
    </div>
  );
  if (!found) {
    return (
      <div className="flex flex-col gap-3">
        {head}
        <p className="inspector-empty">
          Click a unit, class or faction to see it here.
        </p>
      </div>
    );
  }

  const { unit } = found;
  const inArmy = unit ? plan.army.some((a) => a.unitId === unit.id) : false;
  const isEnemy = plan.enemy.some(
    (e) => e.kind === found.target.kind && e.id === found.target.id,
  );
  return (
    <div
      className="flex flex-col gap-3"
      data-inspecting={`${found.target.kind}:${found.target.id}`}
    >
      {head}
      <div className="flex items-center gap-3">
        <EntityGlyph patch={patch} target={found.target} className="size-16" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-heading text-lg font-bold leading-tight">
            {found.name}
          </h3>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {found.kind}
            {found.factionName ? ` · ${found.factionName}` : ""}
            <SourceBadge source={found.source} sourceRef={found.ref} />
          </span>
        </div>
      </div>

      {found.classes.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Classes">
          {found.classes.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="chip-button"
                onClick={() => inspect?.({ kind: "unitClass", id: c.id })}
              >
                <EntityIcon kind="classes" id={c.id} className="size-3.5" />
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {unit ? (
          <Button
            type="button"
            size="sm"
            disabled={inArmy || !fitsFaction(unit, plan.factionId)}
            onClick={() =>
              update({ ...plan, army: editArmy(plan.army, unit.id, 1) })
            }
            className="pointer-coarse:min-h-11"
          >
            {inArmy ? "In my army" : "Add to my army"}
          </Button>
        ) : null}
        {found.target.kind === "faction" ? (
          <Button
            type="button"
            size="sm"
            disabled={plan.factionId === found.target.id}
            onClick={() => update(selectFaction(patch, plan, found.target.id))}
            className="pointer-coarse:min-h-11"
          >
            {plan.factionId === found.target.id
              ? "My faction"
              : "Plan as this faction"}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isEnemy}
            onClick={() =>
              update({
                ...plan,
                enemy: editEnemy(
                  plan.enemy,
                  `${found.target.kind}:${found.target.id}`,
                  1,
                ),
              })
            }
            className="pointer-coarse:min-h-11"
          >
            {isEnemy ? "An enemy" : "Add as enemy"}
          </Button>
        )}
      </div>
      {unit && !inArmy && !fitsFaction(unit, plan.factionId) ? (
        <p className="text-xs text-muted-foreground">
          This unit belongs to another faction than the one you picked.
        </p>
      ) : null}

      <dl className="inspector-facts">
        {found.kind !== "Faction" ? (
          <>
            <dt>Strong against</dt>
            <dd>
              <Names names={found.strongAgainst} />
            </dd>
            <dt>Weak against</dt>
            <dd>
              <Names names={found.weakAgainst} />
            </dd>
          </>
        ) : null}
        {unit ? (
          <>
            <dt>Role</dt>
            <dd>
              <SourcedValue sourced={unit.role} />
            </dd>
            <dt>Stats</dt>
            <dd>
              <StatList stats={unit.stats} />
            </dd>
            <dt>Recruit</dt>
            <dd>
              <CostList patch={patch} costs={unit.recruitCost} />
            </dd>
            <dt>Fight</dt>
            <dd>
              <CostList patch={patch} costs={unit.fightCost} />
            </dd>
          </>
        ) : null}
      </dl>

      {found.units.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Units ({found.units.length})
          </h4>
          <ul className="flex flex-col gap-1">
            {found.units.map((u) => (
              <li key={u.id} data-unit={u.id}>
                <button
                  type="button"
                  className="rail-row"
                  onClick={() => inspect?.({ kind: "unit", id: u.id })}
                >
                  <EntityGlyph
                    patch={patch}
                    target={{ kind: "unit", id: u.id }}
                    className="size-7"
                  />
                  <span className="min-w-0 flex-1 truncate text-left">
                    {u.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
