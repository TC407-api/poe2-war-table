import { EntityIcon, GameIcon } from "@/components/icons/game-icons";
import { artFor, FALLBACK_ICON } from "@/lib/art";
import type { Patch } from "@/lib/game-data/schema";
import type { Target } from "@/lib/war-room/search";

/**
 * The picture for a unit, class or faction: its art when it has some, else
 * an icon in a frame. A unit without art shows its first class's icon; a
 * faction shows its accent colour. Always decoration beside the name.
 */
export function EntityGlyph({
  patch,
  target,
  className = "size-10",
}: {
  patch: Patch;
  target: Target;
  className?: string;
}) {
  const kind = { unit: "units", unitClass: "classes", faction: "factions" }[
    target.kind
  ] as "units" | "classes" | "factions";
  const art = artFor(kind, target.id);
  const classId =
    target.kind === "unitClass"
      ? target.id
      : patch.units.find((u) => u.id === target.id)?.classIds[0];
  return (
    <span
      className={`entity-glyph ${className}`}
      data-faction={target.kind === "faction" ? target.id : undefined}
      aria-hidden="true"
    >
      {art ? (
        // Pre-sized files from public/art; the frame fixes the box, so nothing shifts.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={art.src}
          alt=""
          width={art.width}
          height={art.height}
          loading="lazy"
          decoding="async"
        />
      ) : classId ? (
        <EntityIcon kind="classes" id={classId} className="size-1/2" />
      ) : (
        <GameIcon name={FALLBACK_ICON} className="size-1/2" />
      )}
    </span>
  );
}

/** A unit's classes as small icons with their names for screen readers and tooltips. */
export function ClassIcons({
  patch,
  classIds,
}: {
  patch: Patch;
  classIds: string[];
}) {
  if (classIds.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-1 text-muted-foreground">
      {classIds.map((id) => {
        const name = patch.unitClasses.find((c) => c.id === id)?.name ?? id;
        return (
          <span key={id} title={name} className="inline-flex">
            <EntityIcon kind="classes" id={id} className="size-3.5" />
            <span className="sr-only">{name}</span>
          </span>
        );
      })}
    </span>
  );
}
