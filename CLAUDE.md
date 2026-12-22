@AGENTS.md

# War Table

A free, open-source web planner for armies and strongholds in Path of Exile 2's Conquerors of
Wraeclast league (launch: Friday, December 11, 2026 PST). Public repo: `TC407-api/poe2-war-table`.

## Ground rules

- GitHub owner is `TC407-api`. Vercel team is `loca-lift-ai`. Use no other org, team or domain.
- Keep the code minimal and clean. Add no library beyond the stack below without asking.
- Never invent game data. A value that has not been announced or exported is `null` or an
  empty list.
- Every game value comes from the patch data files. No unit, class, counter or number is
  written into a component.
- The app never reads the game client or its files, and never calls GGG's internal site APIs.
- No GGG logos or art. Every page's footer says: "War Table is a fan-made tool and is not
  affiliated with or endorsed by Grinding Gear Games."
- Security comes first: many players may use this site every day. Never add a login, and never
  ask for or store a Path of Exile account name, password, session cookie, token or any other
  credential. Load no third-party scripts, ads or trackers. Treat share links and submitted
  records as untrusted input: validate with the schema, cap sizes, never render as HTML.
  Links in data must be `https` (`HttpsUrl`). Keep the security headers in `next.config.ts`.
  See `SECURITY.md`.
- Never print, echo, log or commit a secret. The Convex deploy key lives only in Vercel.
- Vercel preview deployments stay off (`previewDeploymentsDisabled` on the project, and
  `git.deploymentEnabled` in `vercel.json`). Production deploys from `main` only.
- This repo is public. No workflow may run on a self-hosted runner, because an outside pull
  request would then run its code on that machine. CI uses `ubuntu-latest` only, with a
  read-only token, no secrets, no remote reusable workflows, and actions pinned to commit SHAs.
  (The Millwright repo carrier refuses a repo whose pull-request CI breaks any of these.)
- Work on a branch and open a pull request. Don't commit to `main` directly.

## Stack

Next.js (App Router, Cache Components on, as create-next-app sets it) and TypeScript, Tailwind,
shadcn/ui, Zod for the game-data schema, Vitest for tests, tsx for scripts, Convex for backend
tables, Vercel for hosting. Node 24 (`.nvmrc`, `engines`). npm.

## Data rules

The schema is `src/lib/game-data/schema.ts` (Zod; the TypeScript types are inferred from it).

- `SourceKind` is `preview` (GGG announcements and coverage), `datamined` (RePoE or poe2db
  exports), `verified` (checked in game) or `community` (player reports and corrections).
- `Sourced<T>` is `{ value: T | null, source, ref?, note? }`. Every number and every game fact
  uses it. `null` means not known yet, and the UI shows "unknown".
- Every entity has an `id` (kebab-case, unique within its file), a `name`, a `source` and an
  optional `ref`.
- An empty `Cost[]` means the cost is not known yet. It never means free. Free is an explicit
  amount of 0. Totals report an empty cost list as unknown.
- A building level's `cost` is the cost of that level alone, so a level-3 building costs
  levels 1 to 3 added up. A level's `produces` lists the troops that level
  unlocks or changes, and troops from lower levels carry over.
- Every reference (`factionId`, `classIds`, `unitId`, `buildingId`, `resourceId`, `EntityRef`)
  must point at something in the same patch. `npm run validate:data` checks this.
- Records people submit (battle reports, corrections) store `Realm` (`pc`, `xbox`, `sony`) and
  `LeagueMode` (`league`, `hardcore`, `ssf`) from the start.
- Every shared plan pins its patch id, so a hotfix never breaks an old link.
- `patch.json` has a `stage`: `preview` before launch, `live` for data from the launched game.
  The home and About pages word themselves from it (`src/components/data-stage.tsx`).

## Patches

```
data/patches/index.json            { current, patches: [{ id, label, gameVersion, createdAt }] }
data/patches/<patchId>/*.json      one file per entity type
```

- Before launch the preview folder can change. After launch a published patch folder is never
  edited in place: a hotfix gets a new folder, a new line in `index.json` and a new entry in
  `src/lib/game-data/patches.ts`.
- JSON is loaded with static imports through the registry, so pages stay static.

## Folder layout

```
data/patches/                 game data, one folder per patch
scripts/validate-data.ts      schema and reference check for every patch folder
scripts/smoke.ts              smoke check of a deployed site (checks in src/lib/smoke.ts)
src/app/                      pages: /, /codex, /counters, /compare, /plan, /about
src/app/s/[slug]/             short link page; the fallback when src/proxy.ts can't reach Convex
src/app/version.json/         prerendered { site, patch, stage, commit } for the smoke check and Watchdog
src/proxy.ts                  /s/<slug> only: 404 for an unknown slug, else redirect to its plan
src/components/               shared components; ui/ holds shadcn components
src/components/plan/          client components for /counters and /plan; the plan lives in the URL
src/components/compare/       the faction table and cards for /compare
src/lib/game-data/            schema, share-link state, reference checks, patch registry
src/lib/planner/              pure planner logic: counters, totals, share-url; each takes the patch
src/lib/planner/__fixtures__/ made-up patches for tests only; never put fixtures in data/patches
src/lib/short-links.ts        pure short-link logic (checks, slug, hourly cap) shared with convex/
convex/                       Convex schema, shortLinks.ts and committed _generated code
.github/workflows/ci.yml      lint, typecheck, tests, data validation, build
```

## Checks

```bash
npm run check          # lint, typecheck, test, validate:data, in that order
npm run build          # must also pass with NEXT_PUBLIC_CONVEX_URL unset
npm run validate:data  # the data check on its own
npm run smoke -- https://poe2-war-table.vercel.app [--expect-patch <id>] [--slug <id>]
npx convex dev --once  # push the Convex schema to the dev deployment
```

## Deploy notes

- The Vercel project is connected to this repo. A merge to `main` deploys production. No other
  branch deploys, and a pull request gets no preview.
- The Vercel build command is `npx convex deploy --cmd 'npm run build'`. With `--cmd`, the
  site is built before the Convex functions are pushed. That is safe only while no page calls
  Convex during the build. If a page ever does, deploy Convex first
  (`npx convex deploy -y && npm run build`) and set `NEXT_PUBLIC_CONVEX_URL` in Vercel by hand.
- Convex has two public functions, both in `convex/shortLinks.ts`: `create({state, patchId})`
  (capped at `SHORT_LINK_HOURLY_CAP` new links an hour) and `get({slug})`. There is no list
  function. A short link stores only the slug, the plan state and its patch id.
- No page calls Convex during the build. `src/proxy.ts` looks a short link up at request time
  (with Cache Components a page can't set a 404 status after its shell streams), and the Short
  link button calls Convex only when tapped. Keep it that way, or the build command above stops being safe.
- There is no Convex React provider: nothing subscribes to Convex, and the provider only added
  JavaScript to every page. The Short link button uses `ConvexHttpClient` when tapped, so the
  app always builds and runs without `NEXT_PUBLIC_CONVEX_URL`.
