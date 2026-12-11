/**
 * Which picture goes with which page or entity id. Paths and alt text only:
 * no names, numbers or game facts. An id with no entry uses its kind's
 * fallback, or no picture when the kind has none yet. Every `src` is a file
 * under `public/`, pre-sized, so `width` and `height` are its real size.
 */
export type ArtRef = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type EntityArtKind = "units" | "factions" | "classes" | "resources";

export type PageArtId =
  | "hero"
  | "hero-portrait"
  | "card-codex"
  | "card-counters"
  | "card-compare"
  | "card-plan";

export const PAGE_ART: Partial<Record<PageArtId, ArtRef>> = {};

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
