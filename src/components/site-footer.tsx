import Link from "next/link";
import { Emblem } from "@/components/icons/emblem";
import { BrassDivider } from "@/components/panel";
import { DISCLAIMER, REPO_URL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-16">
      <BrassDivider />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-6 sm:px-6">
        <Emblem className="size-10 shrink-0 text-primary/80" />
        <div className="flex flex-col gap-2">
          <p>{DISCLAIMER}</p>
          <p className="flex flex-wrap items-center gap-x-4">
            <span className="text-foreground">
              Fan-made. Free. Open source.
            </span>
            <Link
              href="/about"
              className="inline-flex min-h-11 items-center underline-offset-4 hover:text-primary hover:underline sm:min-h-0"
            >
              About
            </Link>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center underline-offset-4 hover:text-primary hover:underline sm:min-h-0"
            >
              Source on GitHub
              <span className="sr-only">, opens in a new tab</span>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
