import type { ReactNode } from "react";

/** The width every inner page sits in. */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      {children}
    </div>
  );
}

/** A page's title and intro line on a thin strip, the same on every inner page. */
export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative isolate flex flex-col gap-3 overflow-hidden rounded-xl border border-border px-5 py-6 shadow-[var(--shadow-panel)] sm:px-7 sm:py-8">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_120%_at_0%_0%,oklch(0.72_0.16_48/18%),transparent_60%),linear-gradient(to_bottom,oklch(0.23_0.013_60),oklch(0.19_0.011_60))]"
      />
      <h1 className="font-heading text-3xl font-bold text-foreground sm:text-4xl">
        {title}
      </h1>
      {children}
    </div>
  );
}

/** A section on an inner page: card background, brass hairline and a display-font title. */
export function Panel({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel @container flex flex-col gap-4 p-4 sm:p-6 ${className}`}>
      {title ? (
        <h2 className="font-heading text-xl font-semibold text-primary">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

/** A thin brass rule with a small diamond, between major sections. */
export function BrassDivider({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`mx-auto flex w-full max-w-4xl items-center gap-3 px-4 text-primary/70 ${className}`}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-current" />
      <svg viewBox="0 0 12 12" className="size-3" fill="currentColor">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-current" />
    </div>
  );
}
