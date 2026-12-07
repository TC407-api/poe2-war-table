import patchIndex from "../../data/patches/index.json";
import { MAX_PARAM_LENGTH } from "./planner/limits";

/**
 * Short links: a slug that stands for a plan's `p` value. This file is pure
 * and has only relative imports, so the Convex functions in convex/ use it
 * as is and the tests run it without Convex. A short link stores the plan
 * and its patch id, and nothing about who made it.
 */

/** New short links allowed per clock hour, across everyone. */
export const SHORT_LINK_HOURLY_CAP = 500;

/** A slug starts at this many characters and only grows if a different plan has it. */
export const SLUG_LENGTH = 10;
export const MIN_SLUG_LENGTH = 8;
export const MAX_SLUG_LENGTH = 22;

const BASE64URL = /^[A-Za-z0-9_-]+$/;
const HOUR_MS = 60 * 60 * 1000;

export type Refusal = "bad-state" | "unknown-patch" | "busy";
export type CreateResult = { slug: string } | { refused: Refusal };

/** Plain sentences the page shows for each refusal. */
export const REFUSAL_TEXT: Record<Refusal, string> = {
  "bad-state": "This plan couldn't be turned into a short link. Copy the long link instead.",
  "unknown-patch": "This plan uses data the site doesn't know. Copy the long link instead.",
  busy: "Short links are busy right now. Copy the long link instead.",
};

export const KNOWN_PATCH_IDS: readonly string[] = patchIndex.patches.map((p) => p.id);

/** The checks `create` runs before it touches the database. */
export function checkCreateInput(state: unknown, patchId: unknown): Refusal | null {
  if (typeof state !== "string" || state.length === 0 || state.length > MAX_PARAM_LENGTH) return "bad-state";
  if (!BASE64URL.test(state)) return "bad-state";
  if (typeof patchId !== "string" || !KNOWN_PATCH_IDS.includes(patchId)) return "unknown-patch";
  return null;
}

/** True when a slug has the shape `create` can make. A page checks this before any lookup. */
export function isSlugShape(slug: string): boolean {
  return slug.length >= MIN_SLUG_LENGTH && slug.length <= MAX_SLUG_LENGTH && BASE64URL.test(slug);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** SHA-256 of the patch id and the state, in base64url (43 characters). */
export async function planDigest(patchId: string, state: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${patchId}\n${state}`);
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
}

/** The slugs to try for a plan, shortest first, all cut from its digest. */
export function slugCandidates(digest: string): string[] {
  const out: string[] = [];
  for (let length = SLUG_LENGTH; length <= MAX_SLUG_LENGTH; length++) out.push(digest.slice(0, length));
  return out;
}

/** The clock hour a time falls in, as a whole number. */
export function hourOf(timeMs: number): number {
  return Math.floor(timeMs / HOUR_MS);
}

export function isOverCap(createdThisHour: number): boolean {
  return createdThisHour >= SHORT_LINK_HOURLY_CAP;
}
