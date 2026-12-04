import Link from "next/link";
import { NAV_LINKS, SITE_NAME } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b">
      <nav className="mx-auto flex w-full max-w-3xl items-center gap-6 px-6 py-4">
        <Link href="/" className="font-heading text-lg font-semibold">
          {SITE_NAME}
        </Link>
        {NAV_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="text-sm underline-offset-4 hover:underline">
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
