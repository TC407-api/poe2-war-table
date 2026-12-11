import { MAX_PARAM_LENGTH } from "@/lib/planner/limits";

/**
 * Keeps a War Room and the panels it popped out on the same plan. A War Room
 * makes a new room id each time it loads and hands it to its pop-outs as
 * `#room=<id>`; they talk over a BroadcastChannel named after it, so two
 * rooms in two tabs (even a duplicated tab) never overwrite each other.
 *
 * Every change carries a version: a counter, then the sender's id to break
 * ties. A window applies only a change newer than the plan it holds, so two
 * windows edited at the same moment still end on the same plan.
 *
 * Messages come from other windows of this site, but they are still read as
 * untrusted: anything that isn't exactly one of the shapes below is dropped.
 */

/** Where a pop-out finds its room id: `#room=<id>`. */
export const ROOM_HASH = "room";
const ROOM_ID = /^[a-z0-9-]{8,64}$/;
/** The `p` alphabet: base64url, as share-url writes it. */
const PARAM = /^[A-Za-z0-9_-]+$/;

/** Which change came last: higher `seq` wins, then the higher sender id. */
export type Version = { seq: number; from: string };

export type SyncMessage =
  /** A window's plan; `param` is its `p`, or null for an empty plan. */
  | ({ type: "plan"; param: string | null } & Version)
  /** A pop-out just opened and asks its War Room for the plan. */
  | { type: "hello" };

export function isNewer(incoming: Version, held: Version): boolean {
  return incoming.seq > held.seq || (incoming.seq === held.seq && incoming.from > held.from);
}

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
  if (message.type !== "plan" || keys !== "from,param,seq,type") return null;
  const { param, seq, from } = message;
  if (!Number.isSafeInteger(seq) || (seq as number) < 0 || !isRoomId(from)) return null;
  const version = { seq: seq as number, from };
  if (param === null) return { type: "plan", param: null, ...version };
  if (
    typeof param === "string" &&
    param.length > 0 &&
    param.length <= MAX_PARAM_LENGTH &&
    PARAM.test(param)
  ) {
    return { type: "plan", param, ...version };
  }
  return null;
}
