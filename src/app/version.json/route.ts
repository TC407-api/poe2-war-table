import { getCurrentPatch } from "@/lib/game-data";
import { buildVersionInfo } from "@/lib/version";

/**
 * Which patch and which build are live, for the smoke check and the Watchdog.
 * It reads nothing at request time, so it is prerendered at build.
 */
export function GET() {
  const { patch } = getCurrentPatch();
  return Response.json(buildVersionInfo(patch, process.env.VERCEL_GIT_COMMIT_SHA));
}
