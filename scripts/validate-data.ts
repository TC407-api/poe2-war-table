import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describeIssues, Patch, PATCH_FILES, PatchIndex } from "../src/lib/game-data/schema";
import { checkPatchIndex, checkPatchReferences } from "../src/lib/game-data/validate";

/**
 * Reads every patch folder from disk, checks it against the schema, then
 * checks its references and index.json. Prints one line per problem and
 * exits non-zero when there is any.
 */

const PATCHES_DIR = join(process.cwd(), "data", "patches");

function readJson(path: string, problems: string[]): unknown {
  if (!existsSync(path)) {
    problems.push(`${path}: file is missing`);
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    problems.push(`${path}: not valid JSON (${(error as Error).message})`);
    return undefined;
  }
}

function loadPatch(folder: string, problems: string[]): Patch | null {
  const raw: Record<string, unknown> = {};
  for (const [key, file] of Object.entries(PATCH_FILES)) {
    raw[key] = readJson(join(PATCHES_DIR, folder, file), problems);
  }
  if (Object.values(raw).includes(undefined)) return null;
  const parsed = Patch.safeParse(raw);
  if (!parsed.success) {
    problems.push(...describeIssues(folder, parsed.error));
    return null;
  }
  problems.push(...checkPatchReferences(parsed.data).map((line) => `${folder}/${line}`));
  return parsed.data;
}

function validateAll(): string[] {
  const problems: string[] = [];
  const folders = new Map<string, Patch | null>();
  for (const entry of readdirSync(PATCHES_DIR, { withFileTypes: true })) {
    if (entry.isDirectory()) folders.set(entry.name, loadPatch(entry.name, problems));
  }
  const index = PatchIndex.safeParse(readJson(join(PATCHES_DIR, "index.json"), problems));
  if (index.success) problems.push(...checkPatchIndex(index.data, folders));
  else problems.push(...describeIssues("index.json", index.error));
  return problems;
}

const problems = validateAll();
if (problems.length > 0) {
  for (const line of problems) console.error(line);
  console.error(`\n${problems.length} problem(s) found in data/patches.`);
  process.exit(1);
}
console.log("data/patches is valid.");
