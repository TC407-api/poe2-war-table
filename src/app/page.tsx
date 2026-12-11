import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { HomeDataNote } from "@/components/data-stage";
import { Emblem } from "@/components/icons/emblem";
import { BrassDivider } from "@/components/panel";
import { pageArt, type ArtRef, type PageArtId } from "@/lib/art";
import { getCurrentPatch } from "@/lib/game-data";

const PAGES = [
  {
    href: "/codex",
    label: "Codex",
    art: "card-codex",
    text: "Every known unit, with its role, classes, costs and counters.",
  },
  {
    href: "/counters",
    label: "Counters",
    art: "card-counters",
    text: "Pick the enemies you face and see what to field against them.",
  },
  {
    href: "/compare",
    label: "Compare",
    art: "card-compare",
    text: "The factions and their strongholds side by side.",
  },
  {
    href: "/plan",
    label: "Plan",
    art: "card-plan",
    text: "Build an army and a stronghold, then send the plan as a link.",
  },
] as const satisfies readonly {
  href: string;
  label: string;
  art: PageArtId;
  text: string;
}[];

const buttonBase =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold transition-[transform,box-shadow,background-color,border-color] duration-150 ease-out active:scale-[0.98]";

/** The hero's art: a wide picture, a portrait crop on phones, preloaded. Nothing until the art lands. */
const PHONE = "(max-width: 640px)";
const PHONE_UP = "(min-width: 641px)";

function HeroArt() {
  const wide = pageArt("hero");
  if (!wide) return null;
  const tall = pageArt("hero-portrait");
  const common = { alt: wide.alt, unoptimized: true, sizes: "100vw", loading: "eager" as const };
  const { src, width, height } = wide;
  const { props: wideProps } = getImageProps({ ...common, src, width, height });
  // Preload only the file this screen will show, so a phone never fetches the wide one,
  // and the AVIF copy where there is one: about 40% of the WebP's bytes. A browser without
  // AVIF skips a preload typed image/avif and falls back to the WebP in <picture>.
  const preloadArt = (art: ArtRef, media: string | undefined) =>
    preload(art.avif ?? art.src, {
      as: "image",
      fetchPriority: "high",
      media,
      ...(art.avif ? { type: "image/avif" } : {}),
    });
  preloadArt(wide, tall ? PHONE_UP : undefined);
  if (tall) preloadArt(tall, PHONE);
  return (
    <picture>
      {tall?.avif ? <source media={PHONE} type="image/avif" srcSet={tall.avif} /> : null}
      {tall ? <source media={PHONE} srcSet={tall.src} /> : null}
      {wide.avif ? <source type="image/avif" srcSet={wide.avif} /> : null}
      {/* eslint-disable-next-line jsx-a11y/alt-text -- getImageProps supplies alt */}
      <img
        {...wideProps}
        fetchPriority="high"
        className="flicker absolute inset-0 -z-20 h-full w-full object-cover object-right"
      />
    </picture>
  );
}

function PageCard({ page }: { page: (typeof PAGES)[number] }) {
  const art = pageArt(page.art);
  return (
    <li>
      <Link
        href={page.href}
        className="panel lift group flex h-full flex-col overflow-hidden focus-visible:outline-offset-4"
      >
        <div className="relative aspect-[4/3] overflow-hidden border-b border-border bg-[radial-gradient(ellipse_at_50%_80%,oklch(0.72_0.16_48/22%),transparent_65%),linear-gradient(to_bottom,oklch(0.2_0.012_60),oklch(0.14_0.01_60))]">
          {art ? (
            <Image
              src={art.src}
              alt={art.alt}
              width={art.width}
              height={art.height}
              unoptimized
              // Below the hero on a phone: never compete with the hero art for a slow connection.
              fetchPriority="low"
              className="lift-art h-full w-full object-cover"
            />
          ) : (
            <Emblem className="lift-art absolute inset-0 m-auto size-20 text-primary/40" />
          )}
        </div>
        <div className="flex flex-col gap-1 p-4">
          <span className="font-heading text-xl font-semibold text-primary transition-colors group-hover:text-accent">
            {page.label}
          </span>
          <span className="text-sm text-muted-foreground">{page.text}</span>
        </div>
      </Link>
    </li>
  );
}

export default function HomePage() {
  const { patch } = getCurrentPatch();
  return (
    <div className="flex flex-col gap-12 pb-4">
      <section className="relative isolate overflow-hidden border-b border-border">
        <HeroArt />
        {/* Darkens the left so the words sit on shadow, and fades into the page below. */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(0.13_0.01_60/96%)_0%,oklch(0.13_0.01_60/80%)_45%,oklch(0.13_0.01_60/20%)_100%),linear-gradient(to_top,var(--background),transparent_35%),radial-gradient(ellipse_60%_80%_at_80%_60%,oklch(0.72_0.16_48/22%),transparent_70%)]"
        />
        {/* Phones show the portrait crop behind the words, so darken it evenly. */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[oklch(0.13_0.01_60/62%)] sm:hidden" />
        <div aria-hidden className="embers -z-10" />
        <div className="mx-auto flex min-h-[28rem] w-full max-w-6xl flex-col justify-center gap-5 px-4 py-14 sm:min-h-[34rem] sm:px-6">
          <h1 className="font-heading text-5xl font-bold text-foreground drop-shadow-[0_2px_12px_oklch(0_0_0/60%)] sm:text-7xl">
            War Table
          </h1>
          <p className="max-w-xl text-base text-foreground/90 sm:text-lg">
            War Table is a free, open-source planner for armies and strongholds
            in Path of Exile 2&apos;s {patch.league} league. It lists the units,
            unit classes and counters that are known so far, so you can work out
            what to field before a battle.
          </p>
          <div className="max-w-xl">
            <HomeDataNote patch={patch} />
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/plan"
              className={`${buttonBase} border border-[oklch(0.85_0.1_85)] bg-[linear-gradient(to_bottom,oklch(0.84_0.12_82),oklch(0.72_0.12_75))] text-primary-foreground shadow-[inset_0_1px_0_oklch(1_0_0/35%),0_6px_20px_-8px_oklch(0.72_0.16_48/70%)] hover:shadow-[inset_0_1px_0_oklch(1_0_0/35%),var(--glow-ember)] hover:-translate-y-0.5`}
            >
              Plan an army
            </Link>
            <Link
              href="/codex"
              className={`${buttonBase} border border-border bg-background/60 text-foreground backdrop-blur hover:-translate-y-0.5 hover:border-primary hover:text-primary`}
            >
              Open the Codex
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 sm:px-6">
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {PAGES.map((page) => (
            <PageCard key={page.href} page={page} />
          ))}
        </ul>
        <BrassDivider className="px-0" />
        <p className="text-center text-sm text-muted-foreground">
          Where the data comes from, and what War Table never does, is on the{" "}
          <Link
            href="/about"
            className="text-primary underline underline-offset-4 hover:text-accent"
          >
            About
          </Link>{" "}
          page.
        </p>
      </div>
    </div>
  );
}
