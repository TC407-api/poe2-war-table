"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_LINKS } from "@/lib/site";

/** The nav links, with the current page underlined in brass. */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex items-center overflow-x-auto px-1 sm:gap-2 [scrollbar-width:none] sm:justify-end sm:px-0">
      {NAV_LINKS.map((link) => {
        const current =
          pathname !== null && (pathname === link.href || pathname.startsWith(`${link.href}/`));
        return (
          <li key={link.href} className="shrink-0">
            <Link
              href={link.href}
              aria-current={current ? "page" : undefined}
              className="group relative inline-flex min-h-11 items-center px-2 text-sm sm:px-2.5 font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground aria-[current=page]:text-primary"
            >
              {link.label}
              <span
                aria-hidden
                className="absolute inset-x-2 bottom-1.5 sm:inset-x-2.5 h-0.5 origin-left scale-x-0 rounded-full bg-primary transition-transform duration-200 ease-out group-hover:scale-x-100 group-aria-[current=page]:scale-x-100"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Reads the path at request time; the header shows NavLinks without it until then. */
export function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}
