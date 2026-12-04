import Link from "next/link";
import { getCurrentPatch } from "@/lib/game-data";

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
      <ul className="flex gap-6">
        <li>
          <Link href="/codex" className="underline underline-offset-4">
            Codex
          </Link>
        </li>
        <li>
          <Link href="/counters" className="underline underline-offset-4">
            Counters
          </Link>
        </li>
        <li>
          <Link href="/plan" className="underline underline-offset-4">
            Plan
          </Link>
        </li>
        <li>
          <Link href="/about" className="underline underline-offset-4">
            About
          </Link>
        </li>
      </ul>
    </div>
  );
}
