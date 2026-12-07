import Link from "next/link";
import { NAV_LINKS, SITE_NAME } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b">
      <nav className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:gap-x-6 sm:px-6 sm:py-4">
        <Link href="/" className="inline-flex min-h-11 items-center font-heading text-lg font-semibold sm:min-h-0">
          {SITE_NAME}
        </Link>
        {NAV_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline sm:min-h-0">
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
