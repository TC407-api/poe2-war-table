import { ConvexHttpClient } from "convex/browser";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { api } from "../../../../convex/_generated/api";
import { PLAN_PARAM } from "@/lib/planner/share-url";
import { isSlugShape } from "@/lib/short-links";

export const metadata: Metadata = { title: "Short link", robots: { index: false } };

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-8 sm:px-6 sm:py-10">
      <p>{children}</p>
      <Link href="/plan" className="inline-flex min-h-11 w-fit items-center underline underline-offset-4 sm:min-h-0">
        Open the planner
      </Link>
    </div>
  );
}

/**
 * Looks the slug up when someone opens the link, never during the build:
 * the slug is only known at request time. A malformed slug never reaches
 * Convex. The plan page checks the plan again, as it does any link.
 */
async function OpenShortLink({ slug }: { slug: string }) {
  if (!isSlugShape(slug)) notFound();
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) return <Notice>Short links aren&apos;t available on this copy of War Table.</Notice>;
  let link: { state: string; patchId: string } | null;
  try {
    link = await new ConvexHttpClient(convexUrl).query(api.shortLinks.get, { slug });
  } catch {
    return <Notice>Short links can&apos;t be opened right now. Try again in a minute.</Notice>;
  }
  if (!link) notFound();
  redirect(`/plan?${PLAN_PARAM}=${encodeURIComponent(link.state)}`);
}

export default function ShortLinkPage({ params }: PageProps<"/s/[slug]">) {
  return (
    <Suspense fallback={<p className="mx-auto w-full max-w-4xl px-4 py-8 text-sm text-muted-foreground sm:px-6">Opening the plan…</p>}>
      {params.then(({ slug }) => (
        <OpenShortLink slug={slug} />
      ))}
    </Suspense>
  );
}
