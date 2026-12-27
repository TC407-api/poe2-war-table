import { MAX_PARAM_LENGTH } from "@/lib/planner/limits";
import { PLAN_PARAM } from "@/lib/planner/share-url";
import { MAX_SLUG_LENGTH, MIN_SLUG_LENGTH } from "@/lib/short-links";

const BASE64URL = /^[A-Za-z0-9_-]+$/;

/**
 * Where a pasted plan link leads on this site, or null when it is not one.
 * Pasted text is untrusted: only the plan itself (the `p` value) or a short
 * link's slug is taken from it, never its host, so the welcome can only ever
 * open a page of this site.
 */
export function planLinkPath(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_PARAM_LENGTH + 512) return null;
  let url: URL;
  try {
    url = new URL(trimmed, "https://war-table.invalid");
  } catch {
    return null;
  }
  const short = /^\/s\/([^/]+)\/?$/.exec(url.pathname);
  if (short) {
    const slug = short[1];
    const ok = slug.length >= MIN_SLUG_LENGTH && slug.length <= MAX_SLUG_LENGTH && BASE64URL.test(slug);
    return ok ? `/s/${slug}` : null;
  }
  const param = url.searchParams.get(PLAN_PARAM);
  if (!param || param.length > MAX_PARAM_LENGTH || !BASE64URL.test(param)) return null;
  return `/plan?${PLAN_PARAM}=${param}`;
}
