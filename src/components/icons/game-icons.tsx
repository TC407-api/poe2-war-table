import { iconFor, type EntityIconKind, type IconName } from "@/lib/art";

/**
 * Class and resource icons, drawn by hand on a 24 px grid with one 1.5 px
 * stroke in the current text colour, so they stay crisp at 16 px. Which icon
 * an id gets is decided in `src/lib/art.ts`.
 */
const PATHS: Record<IconName, string> = {
  helm: "M6 20v-8a6 6 0 0 1 12 0v8M6 14h12M12 14v6M9 20h6",
  skull:
    "M6 11a6 6 0 1 1 12 0c0 2-1 3.5-2 4.5V18H8v-2.5C7 14.5 6 13 6 11zM10 18v2.5M14 18v2.5M9.5 11.5h.01M14.5 11.5h.01M12 5l-1 2.5 1.5 1.5",
  shield: "M12 3l7 2.5V11c0 4.5-3 8-7 10-4-2-7-5.5-7-10V5.5L12 3zM12 3v18",
  bow: "M6 3c7 3 7 15 0 18M6 3v18M3 12h17M17 9l3 3-3 3",
  person: "M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 21v-2a7 7 0 0 1 14 0v2",
  sword: "M20 4l-10 10M20 4h-4M20 4v4M7 11l6 6M9 15l-5 5",
  arrow: "M4 20L20 4M20 4h-6M20 4v6M4 20l4-1M4 20l1-4",
  feather: "M20 4c-8 0-13 5-13 12M7 16c5 0 9-2 11-6M7 16l-3 4M12 8v6M16 6v5",
  paw: "M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM5 14a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM19 14a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 12c-3 0-5 3-5 5.5 0 1.5 1 2.5 2.5 2.5 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c1.5 0 2.5-1 2.5-2.5C17 15 15 12 12 12z",
  mountain: "M3 20l6-12 4 7 2-3 6 8H3zM9 8l2 4",
  coins:
    "M4 7c0-1.5 3-3 6.5-3S17 5.5 17 7s-3 3-6.5 3S4 8.5 4 7zM4 7v4c0 1.5 3 3 6.5 3M17 7v3M7 15c0 1.5 3 3 6.5 3s6.5-1.5 6.5-3-3-3-6.5-3M7 15v3c0 1.5 3 3 6.5 3s6.5-1.5 6.5-3v-3",
  crate: "M4 8l8-4 8 4v9l-8 4-8-4V8zM4 8l8 4 8-4M12 12v9",
  gem: "M7 4h10l4 5-9 11L3 9l4-5zM3 9h18M9 9l3 11 3-11M7 4l2 5M17 4l-2 5",
  hammer: "M14 4l6 6-3 3-6-6 3-3zM12.5 8.5L4 17l3 3 8.5-8.5",
  generic: "M12 3l8 9-8 9-8-9 8-9z",
};

export function GameIcon({
  name,
  className = "size-4",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} shrink-0`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={name}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The icon for a class or resource id; decoration next to its name, never instead of it. */
export function EntityIcon({
  kind,
  id,
  className,
}: {
  kind: EntityIconKind;
  id: string;
  className?: string;
}) {
  return <GameIcon name={iconFor(kind, id)} className={className} />;
}

export const ICON_PATHS = PATHS;
