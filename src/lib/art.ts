/**
 * Which picture goes with which page or entity id. Paths and alt text only:
 * no names, numbers or game facts. An id with no entry uses its kind's
 * fallback, or no picture when the kind has none yet. Page art is decoration
 * next to its own heading, so its alt text is empty. Every `src` is a file
 * under `public/`, pre-sized, so `width` and `height` are its real size.
 */
export type ArtRef = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** A smaller AVIF copy of the same picture, same size, for browsers that take it. */
  avif?: string;
};

export type EntityArtKind = "units" | "factions" | "classes" | "resources";

export type PageArtId =
  | "hero"
  | "hero-portrait"
  | "card-codex"
  | "card-counters"
  | "card-compare"
  | "card-plan";

export const PAGE_ART: Partial<Record<PageArtId, ArtRef>> = {
  hero: {
    src: "/art/hero-war-table.webp",
    avif: "/art/hero-war-table.avif",
    alt: "",
    width: 1600,
    height: 900,
  },
  "hero-portrait": {
    src: "/art/hero-war-table-portrait.webp",
    avif: "/art/hero-war-table-portrait.avif",
    alt: "",
    width: 480,
    height: 640,
  },
  "card-codex": { src: "/art/card-codex.webp", alt: "", width: 640, height: 480 },
  "card-counters": { src: "/art/card-counters.webp", alt: "", width: 640, height: 480 },
  "card-compare": { src: "/art/card-compare.webp", alt: "", width: 640, height: 480 },
  "card-plan": { src: "/art/card-plan.webp", alt: "", width: 640, height: 480 },
};

export const ENTITY_ART: Record<EntityArtKind, Record<string, ArtRef>> = {
  units: {},
  factions: {},
  classes: {},
  resources: {},
};

export const FALLBACK_ART: Partial<Record<EntityArtKind, ArtRef>> = {};

/** The picture for an entity id: its own, else its kind's fallback, else null. */
export function artFor(kind: EntityArtKind, id: string): ArtRef | null {
  return ENTITY_ART[kind][id] ?? FALLBACK_ART[kind] ?? null;
}

/** The picture for a page slot, or null until it has one. */
export function pageArt(id: PageArtId): ArtRef | null {
  return PAGE_ART[id] ?? null;
}

/** Every art reference, for the check that each file exists. */
export function allArt(): ArtRef[] {
  return [
    ...Object.values(PAGE_ART),
    ...Object.values(ENTITY_ART).flatMap((byId) => Object.values(byId)),
    ...Object.values(FALLBACK_ART),
  ].filter((ref): ref is ArtRef => ref !== undefined);
}

/**
 * Icons are drawn by hand in `src/components/icons/game-icons.tsx`; this only
 * says which drawing goes with which class or resource id. An id with no
 * entry, such as one a later patch adds, gets the generic icon.
 */
export const ICON_NAMES = [
  "helm",
  "skull",
  "shield",
  "bow",
  "person",
  "sword",
  "arrow",
  "feather",
  "paw",
  "mountain",
  "coins",
  "crate",
  "gem",
  "hammer",
  "generic",
] as const;
export type IconName = (typeof ICON_NAMES)[number];
export type EntityIconKind = "classes" | "resources";

export const FALLBACK_ICON: IconName = "generic";

export const ENTITY_ICONS: Record<EntityIconKind, Record<string, IconName>> = {
  classes: {
    knight: "helm",
    undead: "skull",
    shield: "shield",
    archer: "bow",
    human: "person",
    melee: "sword",
    ranged: "arrow",
    lightweight: "feather",
    beast: "paw",
    gargantuan: "mountain",
  },
  resources: {
    gold: "coins",
    supplies: "crate",
    jade: "gem",
    "building-cost": "hammer",
  },
};

export function iconFor(kind: EntityIconKind, id: string): IconName {
  return ENTITY_ICONS[kind][id] ?? FALLBACK_ICON;
}
