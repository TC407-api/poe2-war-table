import { describe, expect, it } from "vitest";
import { DISCLAIMER } from "@/lib/site";
import {
  checkFrameAncestors,
  checkNotFound,
  checkPage,
  checkVersion,
  formatResult,
  sameOriginTarget,
  type Fetched,
} from "./smoke";
import { buildVersionInfo } from "./version";
import { buildPatch } from "./planner/__fixtures__/patches";

const CSP = "default-src 'self'; frame-ancestors 'none'";

function res(
  status: number,
  body = "",
  headers: Record<string, string> = {},
): Fetched {
  return { status, body, headers: new Headers(headers) };
}

const page = `<html><footer>${DISCLAIMER}</footer></html>`;
const version = (patch: string, site = "war-table") =>
  JSON.stringify({ site, patch, stage: "preview", commit: null });

describe("smoke checks", () => {
  it("passes a page with 200 and the disclaimer", () => {
    expect(checkPage("/", res(200, page)).ok).toBe(true);
  });

  it("fails a page that answers 500", () => {
    expect(checkPage("/", res(500, page))).toMatchObject({
      ok: false,
      detail: "status 500, expected 200",
    });
  });

  it("fails a page without the disclaimer", () => {
    expect(checkPage("/", res(200, "<html></html>"))).toMatchObject({
      ok: false,
      detail: "disclaimer missing",
    });
  });

  it("fails a not-found page that answers 200", () => {
    expect(checkNotFound("/s/x", res(200, page))).toMatchObject({
      ok: false,
      detail: "status 200, expected 404",
    });
    expect(checkNotFound("/s/x", res(404, page)).ok).toBe(true);
  });

  it("passes the expected patch and fails a wrong one", () => {
    expect(
      checkVersion(
        res(200, version("preview-2026-12-03")),
        "preview-2026-12-03",
      ).ok,
    ).toBe(true);
    expect(
      checkVersion(res(200, version("preview-2026-12-03")), "wrong-id"),
    ).toMatchObject({
      ok: false,
      detail: 'patch is "preview-2026-12-03", expected "wrong-id"',
    });
  });

  it("fails a version file from another site, a bad body or a bad status", () => {
    expect(checkVersion(res(200, version("p", "other")), "p").ok).toBe(false);
    expect(checkVersion(res(200, "<html>"), "p")).toMatchObject({
      ok: false,
      detail: "body is not JSON",
    });
    expect(checkVersion(res(200, "null"), "p").ok).toBe(false);
    expect(checkVersion(res(404, version("p")), "p").ok).toBe(false);
  });

  it("reads the version file the route writes", () => {
    const body = JSON.stringify(
      buildVersionInfo(buildPatch("fixture-2").patch, "96b11d3abcdef"),
    );
    expect(body).toBe(
      '{"site":"war-table","patch":"fixture-2","stage":"preview","commit":"96b11d3"}',
    );
    expect(checkVersion(res(200, body), "fixture-2").ok).toBe(true);
  });

  it("fails a missing or weak Content-Security-Policy", () => {
    expect(
      checkFrameAncestors(res(200, page, { "content-security-policy": CSP }))
        .ok,
    ).toBe(true);
    expect(checkFrameAncestors(res(200, page))).toMatchObject({ ok: false });
    expect(
      checkFrameAncestors(
        res(200, page, { "content-security-policy": "default-src 'self'" }),
      ).ok,
    ).toBe(false);
  });

  it("follows a redirect only to the same origin", () => {
    const base = "https://poe2-war-table.vercel.app";
    expect(sameOriginTarget("/plan?p=x", `${base}/s/abc`, base)).toBe(
      `${base}/plan?p=x`,
    );
    expect(
      sameOriginTarget("https://evil.example/plan", `${base}/s/abc`, base),
    ).toBeNull();
    expect(
      sameOriginTarget("//evil.example/plan", `${base}/s/abc`, base),
    ).toBeNull();
    expect(
      sameOriginTarget("http://poe2-war-table.vercel.app/", `${base}/`, base),
    ).toBeNull();
    expect(sameOriginTarget("http://[invalid", "not-a-url", base)).toBeNull();
  });

  it("formats pass and fail check results", () => {
    expect(formatResult({ name: "/", ok: true, detail: "200 with disclaimer" })).toBe(
      "PASS  /  200 with disclaimer",
    );
    expect(formatResult({ name: "/missing", ok: false, detail: "status 200, expected 404" })).toBe(
      "FAIL  /missing  status 200, expected 404",
    );
  });
});

describe("buildVersionInfo", () => {
  it("is null for a missing or malformed commit", () => {
    const patch = buildPatch("fixture-2", "live").patch;
    expect(buildVersionInfo(patch, undefined)).toEqual({
      site: "war-table",
      patch: "fixture-2",
      stage: "live",
      commit: null,
    });
    expect(buildVersionInfo(patch, "not a sha").commit).toBeNull();
  });
});
