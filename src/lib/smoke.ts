import { DISCLAIMER } from "@/lib/site";
import { SITE_ID } from "@/lib/version";

/**
 * The checks behind `npm run smoke`. Each takes a response that has already
 * been fetched, so tests can feed it made-up responses, failures included.
 */

export const PAGE_PATHS = [
  "/",
  "/codex",
  "/counters",
  "/compare",
  "/plan",
  "/about",
] as const;
export const MISSING_PAGE_PATH = "/this-page-does-not-exist";
/** Has the shape of a slug, so the lookup runs, but no link has it. */
export const MADE_UP_SLUG = "NoSuchLink0";
export const REQUEST_TIMEOUT_MS = 15_000;
export const MAX_REDIRECTS = 5;

export type Fetched = { status: number; headers: Headers; body: string };
export type CheckResult = { name: string; ok: boolean; detail: string };

const pass = (name: string, detail: string): CheckResult => ({
  name,
  ok: true,
  detail,
});
const fail = (name: string, detail: string): CheckResult => ({
  name,
  ok: false,
  detail,
});

/** A page that must answer 200 and carry the disclaimer. */
export function checkPage(name: string, res: Fetched): CheckResult {
  if (res.status !== 200)
    return fail(name, `status ${res.status}, expected 200`);
  if (!res.body.includes(DISCLAIMER)) return fail(name, "disclaimer missing");
  return pass(name, "200 with disclaimer");
}

/** A page that must not exist. */
export function checkNotFound(name: string, res: Fetched): CheckResult {
  if (res.status !== 404)
    return fail(name, `status ${res.status}, expected 404`);
  return pass(name, "404");
}

/** /version.json must name this site and the expected patch. */
export function checkVersion(res: Fetched, expectedPatch: string): CheckResult {
  const name = "/version.json";
  if (res.status !== 200)
    return fail(name, `status ${res.status}, expected 200`);
  let info: unknown;
  try {
    info = JSON.parse(res.body);
  } catch {
    return fail(name, "body is not JSON");
  }
  if (typeof info !== "object" || info === null)
    return fail(name, "body is not an object");
  const { site, patch, stage, commit } = info as Record<string, unknown>;
  if (site !== SITE_ID)
    return fail(name, `site is ${JSON.stringify(site)}, expected "${SITE_ID}"`);
  if (patch !== expectedPatch)
    return fail(
      name,
      `patch is ${JSON.stringify(patch)}, expected "${expectedPatch}"`,
    );
  return pass(
    name,
    `patch ${patch}, stage ${String(stage)}, commit ${String(commit)}`,
  );
}

/** The home page must forbid framing through its Content-Security-Policy. */
export function checkFrameAncestors(res: Fetched): CheckResult {
  const name = "CSP on /";
  const csp = res.headers.get("content-security-policy");
  if (!csp) return fail(name, "no Content-Security-Policy header");
  if (!csp.includes("frame-ancestors 'none'"))
    return fail(name, "CSP lacks frame-ancestors 'none'");
  return pass(name, "frame-ancestors 'none'");
}

/**
 * Where a redirect may be followed: the same origin as the base, and nowhere
 * else. Returns null for a redirect to another host.
 */
export function sameOriginTarget(
  location: string,
  current: string,
  base: string,
): string | null {
  let target: URL;
  try {
    target = new URL(location, current);
  } catch {
    return null;
  }
  return target.origin === new URL(base).origin ? target.href : null;
}

export function formatResult(result: CheckResult): string {
  return `${result.ok ? "PASS" : "FAIL"}  ${result.name}  ${result.detail}`;
}
