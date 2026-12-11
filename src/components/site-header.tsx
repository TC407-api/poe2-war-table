import Link from "next/link";
import { Suspense } from "react";
import { Emblem } from "@/components/icons/emblem";
import { ActiveNavLinks, NavLinks } from "@/components/nav-links";
import { SITE_NAME } from "@/lib/site";

/**
 * Sticky, translucent header. On phones the nav is one row that scrolls
 * sideways under faded edges, so it never wraps.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-3 sm:gap-6 sm:px-6">
        <Link
          href="/"
          prefetch={false}
          className="group flex min-h-11 shrink-0 items-center gap-2 py-2 text-primary"
          aria-label={`${SITE_NAME}, home`}
        >
          <Emblem className="size-8 transition-transform duration-200 ease-out group-hover:rotate-[-8deg]" />
          <span className="hidden font-heading text-lg font-bold tracking-wider text-foreground min-[400px]:inline">
            {SITE_NAME}
          </span>
        </Link>
        <nav
          aria-label="Main"
          className="relative min-w-0 flex-1 [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-16px),transparent)] sm:[mask-image:none]"
        >
          <Suspense fallback={<NavLinks pathname={null} />}>
            <ActiveNavLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
