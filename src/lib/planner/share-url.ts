import {
  checkPlanState,
  type PatchLookup,
  type PlanCheck,
  type PlanState,
} from "@/lib/game-data/share-state";

/**
 * A plan in a share link: compact JSON, compressed with the built-in
 * CompressionStream ("deflate-raw"), written as base64url in the `p` query
 * parameter. A link is untrusted input, so decoding limits its size, never
 * throws, and checks the result against the PlanState schema and its patch.
 */

export const PLAN_PARAM = "p";

/** Longest `p` value that decode will look at. */
const MAX_PARAM_LENGTH = 4096;
/** Largest JSON that decode will inflate, which stops a decompression bomb. */
const MAX_JSON_BYTES = 64 * 1024;

type ByteTransform = ReadableWritablePair<Uint8Array, BufferSource>;

async function transform(bytes: Uint8Array, stream: unknown, limit: number): Promise<Uint8Array> {
  const reader = new Blob([bytes as BufferSource])
    .stream()
    .pipeThrough(stream as ByteTransform)
    .getReader();
  const out = new Uint8Array(limit);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out.slice(0, size);
    if (size + value.length > limit) {
      await reader.cancel();
      throw new Error("too large");
    }
    out.set(value, size);
    size += value.length;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export async function encodePlan(plan: PlanState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(plan));
  const packed = await transform(json, new CompressionStream("deflate-raw"), MAX_JSON_BYTES);
  return toBase64Url(packed);
}

async function unpack(param: string): Promise<unknown> {
  if (param.length === 0 || param.length > MAX_PARAM_LENGTH) throw new Error("bad length");
  if (!/^[A-Za-z0-9_-]+$/.test(param)) throw new Error("not base64url");
  const stream = new DecompressionStream("deflate-raw");
  const json = await transform(fromBase64Url(param), stream, MAX_JSON_BYTES);
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json));
}

/**
 * Reads a `p` value back into a plan. The patch lookup is passed in, so a
 * link pinned to an older patch opens on that patch, and tests can use
 * fixture patches. Any failure comes back as `{ ok: false }`.
 */
export async function decodePlan(param: string, getPatch: PatchLookup): Promise<PlanCheck> {
  let raw: unknown;
  try {
    raw = await unpack(param);
  } catch {
    return { ok: false, problems: ["the link could not be decoded"] };
  }
  return checkPlanState(raw, getPatch);
}
