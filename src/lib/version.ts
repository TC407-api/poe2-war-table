import type { PatchInfo, PatchStage } from "@/lib/game-data/schema";

export const SITE_ID = "war-table";

export type VersionInfo = {
  site: typeof SITE_ID;
  patch: string;
  stage: PatchStage;
  commit: string | null;
};

const SHORT_SHA_LENGTH = 7;

/** The body of /version.json. The commit is null when the build has no git sha. */
export function buildVersionInfo(patch: PatchInfo, commitSha: string | undefined): VersionInfo {
  const commit = commitSha && /^[0-9a-f]{7,40}$/i.test(commitSha) ? commitSha.slice(0, SHORT_SHA_LENGTH) : null;
  return { site: SITE_ID, patch: patch.id, stage: patch.stage, commit };
}
