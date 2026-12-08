/**
 * Smoke check for a deployed War Table.
 *
 *   npm run smoke -- <base-url> [--expect-patch <id>] [--slug <id>]
 *
 * Prints one line per check and exits 1 when any fails. Uses the built-in
 * fetch: each request times out after 15 seconds, and a redirect is followed
 * only to the same origin.
 */
import { readFileSync } from "node:fs";
import {
  checkFrameAncestors,
  checkNotFound,
  checkPage,
  checkVersion,
  formatResult,
  MADE_UP_SLUG,
  MAX_REDIRECTS,
  MISSING_PAGE_PATH,
  PAGE_PATHS,
  REQUEST_TIMEOUT_MS,
  sameOriginTarget,
  type CheckResult,
  type Fetched,
} from "../src/lib/smoke";

type Options = { base: string; expectPatch: string; slug: string | null };

function readOptions(argv: string[]): Options {
  const flag = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? (argv[i + 1] ?? null) : null;
  };
  const base = argv.find(
    (arg, i) => !arg.startsWith("--") && !argv[i - 1]?.startsWith("--"),
  );
  if (!base || !/^https?:\/\//.test(base)) {
    throw new Error(
      "usage: npm run smoke -- <base-url> [--expect-patch <id>] [--slug <id>]",
    );
  }
  const index = JSON.parse(readFileSync("data/patches/index.json", "utf8")) as {
    current: string;
  };
  return {
    base: base.replace(/\/+$/, ""),
    expectPatch: flag("--expect-patch") ?? index.current,
    slug: flag("--slug"),
  };
}

async function fetchSameOrigin(base: string, path: string): Promise<Fetched> {
  let url = base + path;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) {
      return {
        status: res.status,
        headers: res.headers,
        body: await res.text(),
      };
    }
    const next = sameOriginTarget(location, url, base);
    if (!next) throw new Error(`redirect to another host: ${location}`);
    url = next;
  }
  throw new Error(`more than ${MAX_REDIRECTS} redirects`);
}

async function run(
  name: string,
  check: () => Promise<CheckResult>,
): Promise<CheckResult> {
  try {
    return await check();
  } catch (error) {
    return {
      name,
      ok: false,
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  const { base, expectPatch, slug } = readOptions(process.argv.slice(2));
  const get = (path: string) => fetchSameOrigin(base, path);
  const checks: Array<[string, () => Promise<CheckResult>]> = [
    ...PAGE_PATHS.map((p): [string, () => Promise<CheckResult>] => [
      p,
      async () => checkPage(p, await get(p)),
    ]),
    [
      MISSING_PAGE_PATH,
      async () =>
        checkNotFound(MISSING_PAGE_PATH, await get(MISSING_PAGE_PATH)),
    ],
    [
      `/s/${MADE_UP_SLUG}`,
      async () =>
        checkNotFound(`/s/${MADE_UP_SLUG}`, await get(`/s/${MADE_UP_SLUG}`)),
    ],
    [
      "/version.json",
      async () => checkVersion(await get("/version.json"), expectPatch),
    ],
    ["CSP on /", async () => checkFrameAncestors(await get("/"))],
  ];
  if (slug)
    checks.push([
      `/s/${slug}`,
      async () => checkPage(`/s/${slug}`, await get(`/s/${slug}`)),
    ]);
  const results = await Promise.all(
    checks.map(([name, check]) => run(name, check)),
  );
  for (const result of results) console.log(formatResult(result));
  const failed = results.filter((r) => !r.ok).length;
  console.log(
    failed
      ? `${failed} of ${results.length} checks failed`
      : `all ${results.length} checks passed`,
  );
  process.exitCode = failed ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
