"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Emblem } from "@/components/icons/emblem";
import { NAV_LINKS, SITE_NAME } from "@/lib/site";

/**
 * Sticky, translucent header. On phones the nav is one row that scrolls
 * sideways under faded edges, so it never wraps.
 */
export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-3 sm:gap-6 sm:px-6">
        <Link
          href="/"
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
          <ul className="flex items-center gap-1 overflow-x-auto px-2 [scrollbar-width:none] sm:justify-end sm:gap-2 sm:px-0">
            {NAV_LINKS.map((link) => {
              const current =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <li key={link.href} className="shrink-0">
                  <Link
                    href={link.href}
                    aria-current={current ? "page" : undefined}
                    className="group relative inline-flex min-h-11 items-center px-2.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground aria-[current=page]:text-primary"
                  >
                    {link.label}
                    <span
                      aria-hidden
                      className="absolute inset-x-2.5 bottom-1.5 h-0.5 origin-left scale-x-0 rounded-full bg-primary transition-transform duration-200 ease-out group-hover:scale-x-100 group-aria-[current=page]:scale-x-100"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
