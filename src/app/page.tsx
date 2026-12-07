import Link from "next/link";
import { getCurrentPatch } from "@/lib/game-data";

const PAGES = [
  { href: "/codex", label: "Codex", text: "Every known unit, with its role, classes, costs and counters." },
  { href: "/counters", label: "Counters", text: "Pick the enemies you face and see what to field against them." },
  { href: "/compare", label: "Compare", text: "The factions and their strongholds side by side." },
  { href: "/plan", label: "Plan", text: "Build an army and a stronghold, then send the plan as a link." },
] as const;

export default function HomePage() {
  const { patch } = getCurrentPatch();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-3xl font-semibold">War Table</h1>
      <p>
        War Table is a free, open-source planner for armies and strongholds in Path of Exile 2&apos;s{" "}
        {patch.league} league. It lists the units, unit classes and counters that are known so far, so
        you can work out what to field before a battle.
      </p>
      <p className="text-muted-foreground">
        The numbers are preview data until the league launches. Anything that has not been announced
        is shown as unknown.
      </p>
      <ul className="flex flex-col gap-3">
        {PAGES.map((page) => (
          <li key={page.href} className="flex flex-col sm:flex-row sm:gap-2">
            <Link
              href={page.href}
              className="inline-flex min-h-11 w-fit items-center font-medium underline underline-offset-4 sm:min-h-0"
            >
              {page.label}
            </Link>
            <span className="text-muted-foreground">{page.text}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Where the data comes from, and what War Table never does, is on the{" "}
        <Link href="/about" className="underline underline-offset-4">
          About
        </Link>{" "}
        page.
      </p>
    </div>
  );
}
