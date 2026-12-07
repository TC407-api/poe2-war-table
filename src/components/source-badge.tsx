import type { SourceKind } from "@/lib/game-data/schema";

/** The word on each badge. The badge always shows it, so color is never the only cue. */
export const SOURCE_LABELS: Record<SourceKind, string> = {
  preview: "Preview",
  datamined: "Datamined",
  verified: "Verified",
  community: "Community",
};

/** One line per kind, for the legend and the About page. */
export const SOURCE_DESCRIPTIONS: Record<SourceKind, string> = {
  preview:
    "From Grinding Gear Games' announcements and press coverage, before the league is out.",
  datamined:
    "Read from the game's data files through the RePoE or poe2db exports.",
  verified: "Checked in the game by a player.",
  community:
    "Reported or corrected by players and not checked in the game yet.",
};

/** Each pair keeps text contrast above 4.5 to 1, in light and dark. */
const KIND_CLASSES: Record<SourceKind, string> = {
  preview:
    "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100",
  datamined:
    "border-sky-300 bg-sky-100 text-sky-900 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100",
  verified:
    "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100",
  community:
    "border-violet-300 bg-violet-100 text-violet-900 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-100",
};

const BASE_CLASS =
  "inline-flex items-center rounded border px-1.5 align-middle text-xs leading-5 font-medium whitespace-nowrap";

/**
 * The source of a value or a counter. `sourceRef` is the data's `ref` (React
 * keeps the prop name `ref` for itself). An https link opens that page in a
 * new tab; anything else renders no link.
 */
export function SourceBadge({
  source,
  sourceRef,
}: {
  source: SourceKind;
  sourceRef?: string;
}) {
  const className = `${BASE_CLASS} ${KIND_CLASSES[source]}`;
  const label = SOURCE_LABELS[source];
  if (sourceRef?.startsWith("https://")) {
    return (
      <a
        href={sourceRef}
        target="_blank"
        rel="noopener noreferrer"
        className={`${className} underline-offset-2 hover:underline`}
        data-source={source}
      >
        {label}
        <span className="sr-only"> source, opens in a new tab</span>
      </a>
    );
  }
  return (
    <span className={className} data-source={source}>
      {label}
    </span>
  );
}

/** "What the labels mean", folded so it doesn't take up a phone screen. */
export function SourceLegend() {
  return (
    <details className="rounded-md border px-3 py-2 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium sm:min-h-0">
        What the labels mean
      </summary>
      <SourceDescriptions className="mt-2" />
    </details>
  );
}

/** The four kinds with one line each. */
export function SourceDescriptions({ className = "" }: { className?: string }) {
  const kinds = Object.keys(SOURCE_LABELS) as SourceKind[];
  return (
    <ul className={`flex flex-col gap-2 ${className}`}>
      {kinds.map((kind) => (
        <li key={kind} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-2">
          <span>
            <SourceBadge source={kind} />
          </span>
          <span>{SOURCE_DESCRIPTIONS[kind]}</span>
        </li>
      ))}
    </ul>
  );
}
