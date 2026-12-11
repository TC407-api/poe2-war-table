import { MAX_PARAM_LENGTH } from "@/lib/planner/limits";

/**
 * Keeps a War Room and the panels it popped out on the same plan. Every
 * window of one room shares a room id; they talk over a BroadcastChannel
 * named after it, so two rooms open in two tabs never overwrite each other.
 *
 * Messages come from other windows of this site, but they are still read as
 * untrusted: anything that isn't exactly one of the shapes below is dropped.
 */

/** Where a pop-out finds its room id: `#room=<id>`. */
export const ROOM_HASH = "room";
/** The tab's own room id, so a reloaded room or pop-out stays in sync. */
export const ROOM_STORAGE_KEY = "war-table-room";

const ROOM_ID = /^[a-z0-9-]{8,64}$/;
/** The `p` alphabet: base64url, as share-url writes it. */
const PARAM = /^[A-Za-z0-9_-]+$/;

export type SyncMessage =
  /** This window's plan changed; `param` is the new `p`, or null for an empty plan. */
  | { type: "plan"; param: string | null }
  /** A window just opened and asks the others for the room's plan. */
  | { type: "hello" };

export function isRoomId(value: unknown): value is string {
  return typeof value === "string" && ROOM_ID.test(value);
}

export function channelName(roomId: string): string {
  return `war-table-plan:${roomId}`;
}

/** Reads `#room=<id>` from a location hash, or null if there is none or it's malformed. */
export function roomFromHash(hash: string): string | null {
  const id = new URLSearchParams(hash.replace(/^#/, "")).get(ROOM_HASH);
  return isRoomId(id) ? id : null;
}

/** The hash a pop-out is opened with. */
export function roomHash(roomId: string): string {
  return `#${ROOM_HASH}=${roomId}`;
}

export function newRoomId(): string {
  return crypto.randomUUID();
}

export function parseSyncMessage(data: unknown): SyncMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  const keys = Object.keys(message).sort().join(",");
  if (message.type === "hello" && keys === "type") return { type: "hello" };
  if (message.type !== "plan" || keys !== "param,type") return null;
  const { param } = message;
  if (param === null) return { type: "plan", param: null };
  if (
    typeof param === "string" &&
    param.length > 0 &&
    param.length <= MAX_PARAM_LENGTH &&
    PARAM.test(param)
  ) {
    return { type: "plan", param };
  }
  return null;
}
