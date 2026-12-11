/**
 * War Table's emblem: a castle tower inside a brass ring, with two banner pins
 * crossed behind it. Original, drawn by hand; `src/app/icon.svg` is the same
 * drawing as a file.
 */
export function Emblem({ className = "size-8", title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="32" cy="32" r="29" strokeWidth="3" />
      <circle cx="32" cy="32" r="24.5" strokeWidth="1" opacity="0.6" />
      {/* Banner pins, crossed behind the tower. */}
      <path d="M14 50 L44 13" strokeWidth="2" />
      <path d="M50 50 L20 13" strokeWidth="2" />
      <path d="M44 13 l6 2.5 -6 3.5 z" fill="currentColor" strokeWidth="1" />
      <path d="M20 13 l-6 2.5 6 3.5 z" fill="currentColor" strokeWidth="1" />
      {/* The tower. */}
      <path
        d="M23 50 V28 h3 v-4 h3 v4 h2 v-4 h2 v4 h2 v-4 h3 v4 h3 V50 Z"
        fill="var(--background, #110c09)"
        strokeWidth="2"
      />
      <path d="M29 50 v-7 a3 3 0 0 1 6 0 v7" strokeWidth="2" />
      <path d="M31 33 h2 v4 h-2 z" fill="currentColor" strokeWidth="1" />
      <path d="M19 50 H45" strokeWidth="2.5" />
    </svg>
  );
}
