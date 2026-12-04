import { patches, patchIndex } from "./patches";
import type { Patch } from "./schema";

/** Returns the patch with this id, or undefined when there is none. */
export function getPatch(id: string): Patch | undefined {
  return Object.hasOwn(patches, id) ? patches[id] : undefined;
}

export function getCurrentPatch(): Patch {
  const patch = getPatch(patchIndex.current);
  if (!patch) throw new Error(`Current patch "${patchIndex.current}" is not in the registry`);
  return patch;
}

export { patchIndex };
