import type { Metadata } from "next";
import { AboutDataSource, AboutThanks } from "@/components/data-stage";
import { SourceDescriptions } from "@/components/source-badge";
import { getCurrentPatch } from "@/lib/game-data";
import { DISCLAIMER, REPO_URL } from "@/lib/site";

export const metadata: Metadata = { title: "About" };

const linkClass = "underline underline-offset-4";
const PATCH_NOTES_URL = "https://pathofexile2.com/community/post/683";

export default function AboutPage() {
  const { patch } = getCurrentPatch();
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-heading text-3xl font-semibold">About</h1>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Where the data comes from</h2>
        <AboutDataSource patch={patch} />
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
        <h2 className="font-heading text-xl font-semibold">What GGG&apos;s 1.0.0 notes say</h2>
        <ul className="flex list-disc flex-col gap-1 pl-6">
          <li>
            Teaming up with your faction to capture castles is described as a new global feature for
            everyone who has completed the endgame storyline.
          </li>
          <li>Any castle held by your faction can serve as a launching point for exploring the Atlas.</li>
          <li>
            Standard, Hardcore and Solo Self-Found versions of the league share the same core
            mechanics. If you die in Hardcore, you continue in the Standard version of the league.
          </li>
          <li>
            There are three factions, but the notes don&apos;t name them. The faction names here come
            from earlier preview coverage.
          </li>
        </ul>
        <p>
          Source:{" "}
          <a className={linkClass} href={PATCH_NOTES_URL}>
            Content Update 1.0.0
          </a>
          .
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
        <AboutThanks patch={patch} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Disclaimer</h2>
        <p>{DISCLAIMER}</p>
      </section>
    </div>
  );
}
