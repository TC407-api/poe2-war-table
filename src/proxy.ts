import { ConvexHttpClient } from "convex/browser";
import { NextResponse, type NextRequest } from "next/server";
import { api } from "../convex/_generated/api";
import { PLAN_PARAM } from "@/lib/planner/share-url";
import { isSlugShape } from "@/lib/short-links";

/**
 * Answers a short link that does not exist with HTTP 404. The page under
 * /s/[slug] looks the slug up after its shell has streamed, and with Cache
 * Components a status can no longer change then, so the check runs here,
 * before rendering. A real link redirects to its plan from here, so the slug
 * is looked up once. When Convex is not set up or the lookup fails, the
 * request goes on to the page, which shows its notice.
 */
export const config = { matcher: "/s/:slug" };

/** A path no route matches, so Next answers it with the not-found page and 404. */
const NOT_FOUND_PATH = "/s";

export async function proxy(request: NextRequest) {
  const slug = readSlug(request.nextUrl.pathname);
  if (!isSlugShape(slug)) return notFoundResponse(request);
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) return NextResponse.next();
  try {
    const link = await new ConvexHttpClient(convexUrl).query(api.shortLinks.get, { slug });
    if (!link) return notFoundResponse(request);
    const plan = new URL("/plan", request.url);
    plan.searchParams.set(PLAN_PARAM, link.state);
    return NextResponse.redirect(plan);
  } catch {
    return NextResponse.next();
  }
}

function notFoundResponse(request: NextRequest) {
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), {
    status: 404,
  });
}

/** The slug from /s/<slug>, or "" when its percent-encoding is broken. */
function readSlug(pathname: string): string {
  try {
    return decodeURIComponent(pathname.slice("/s/".length));
  } catch {
    return "";
  }
}
