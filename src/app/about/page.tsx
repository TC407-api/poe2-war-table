import type { Metadata } from "next";
import { SourceDescriptions } from "@/components/source-badge";
import { getCurrentPatch } from "@/lib/game-data";
import { DISCLAIMER, REPO_URL } from "@/lib/site";

export const metadata: Metadata = { title: "About" };

const linkClass = "underline underline-offset-4";

export default function AboutPage() {
  const { patch } = getCurrentPatch();
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-heading text-3xl font-semibold">About</h1>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Where the data comes from</h2>
        <p>
          Right now War Table holds preview data: what Grinding Gear Games has announced about the{" "}
          {patch.league} league, and press coverage of those announcements. From patch day the numbers
          will come from the{" "}
          <a className={linkClass} href="https://github.com/repoe-fork/poe2">
            RePoE
          </a>{" "}
          and{" "}
          <a className={linkClass} href="https://poe2db.tw">
            poe2db
          </a>{" "}
          exports, and from players checking them in the game.
        </p>
        <p>
          Every value is labelled with its source: preview, datamined, verified or community. A value
          that is not known yet is shown as unknown. Nothing is guessed.
        </p>
        <h3 className="font-heading text-lg font-medium">What the labels mean</h3>
        <SourceDescriptions />
        <p>The current data ({patch.label}) was built from these pages:</p>
        <ul className="flex list-disc flex-col gap-1 pl-6">
          {patch.sources.map((url) => (
            <li key={url} className="break-all">
              <a className={linkClass} href={url}>
                {url}
              </a>
            </li>
          ))}
        </ul>
        <p>
          War Table has no login and never asks for your Path of Exile account, password or session
          cookie.
        </p>
        <p>
          A plan lives in its link. If you make a short link, War Table stores only that plan, so the
          short link can open it. Nothing about you is stored.
        </p>
        <p>
          War Table never reads the game client or its files, and never calls Grinding Gear Games&apos;
          internal site APIs.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Credits</h2>
        <p>
          War Table is free and open source under the MIT license, built by the War Table
          contributors. The code and the data are on{" "}
          <a className={linkClass} href={REPO_URL}>
            GitHub
          </a>
          , and corrections are welcome there.
        </p>
        <p>
          Thanks to Grinding Gear Games for the game, to the writers whose coverage is linked above,
          and to the RePoE and poe2db maintainers for their data exports.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Disclaimer</h2>
        <p>{DISCLAIMER}</p>
      </section>
    </div>
  );
}
