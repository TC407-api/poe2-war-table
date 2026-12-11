import type { Metadata } from "next";
import { AboutDataSource, AboutThanks } from "@/components/data-stage";
import { SourceDescriptions } from "@/components/source-badge";
import { getCurrentPatch } from "@/lib/game-data";
import { PageHeader, PageShell, Panel } from "@/components/panel";
import { DISCLAIMER, REPO_URL } from "@/lib/site";

export const metadata: Metadata = { title: "About" };

const linkClass = "underline underline-offset-4";
const PATCH_NOTES_URL = "https://pathofexile2.com/community/post/683";

export default function AboutPage() {
  const { patch } = getCurrentPatch();
  return (
    <PageShell>
      <PageHeader title="About" />

      <Panel title={"Where the data comes from"}>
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
      </Panel>

      <Panel title={"What GGG's 1.0.0 notes say"}>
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
      </Panel>

      <Panel title={"Credits"}>
        <p>
          War Table is free and open source under the MIT license, built by the War Table
          contributors. The code and the data are on{" "}
          <a className={linkClass} href={REPO_URL}>
            GitHub
          </a>
          , and corrections are welcome there.
        </p>
        <AboutThanks patch={patch} />
      </Panel>

      <Panel title={"Disclaimer"}>
        <p>{DISCLAIMER}</p>
      </Panel>
    </PageShell>
  );
}
