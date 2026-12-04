# War Table

War Table is a free, open-source web planner for armies and strongholds in Path of Exile 2's
Conquerors of Wraeclast league. It lists the units, unit classes and counters that are known,
shows what to field against an enemy, and lets you build a plan and share it as a link.
A plan is stored in its link, not on a server, and War Table has no login: it never asks
for your Path of Exile account, password or session cookie (see [SECURITY.md](SECURITY.md)).

The league launches on Friday, December 11, 2026 (PST). Until then every number in War Table
is **preview data**, taken from public announcements and coverage. Anything not announced is
shown as "unknown". Nothing is guessed.

The live site is https://poe2-war-table.vercel.app.

## Run it

You need Node 24 (see `.nvmrc`) and npm.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

The app builds and runs without a backend. Convex is only used for tables that later features
need, and the app works when `NEXT_PUBLIC_CONVEX_URL` is not set.

## Checks

```bash
npm run check   # lint, typecheck, tests and data validation, in that order
npm run build
```

`npm run validate:data` on its own checks every patch folder under `data/patches` against
the schema and checks that every reference points at something in the same patch.

## Data sources

Game data lives in `data/patches/<patchId>/*.json`. Every value records where it came from:

- **preview**: announcements by Grinding Gear Games and press coverage of them.
- **datamined**: exports from [RePoE](https://github.com/repoe-fork/poe2) and
  [poe2db](https://poe2db.tw), from patch day.
- **verified**: checked in the game.
- **community**: player reports and corrections.

The preview patch was built from these pages:

- [Grinding Gear Games press release](https://www.pathofexile.com/forum/view-thread/4013917/page/1)
- [PoE Vault explainer](https://www.poe-vault.com/poe2/news/conquerors-of-wraeclast-explained-path-of-exile-2s-1-0-league-has-you-raise-an-army)
- [OutputLag](https://outputlag.com/news/path-of-exile-2-1-0-league-pits-factions-against-each-other-for-100-shared-castles/)
- [ExpCarry](https://expcarry.com/poe-2-conquerors-factions-guide) (used only for one
  unconfirmed note on switching factions)

War Table never reads the game client or its files, and never calls Grinding Gear Games'
internal site APIs.

## Contributing

Corrections are welcome. Change the JSON under `data/patches`, give each value a `source` and,
where you have one, a `ref` URL, then run `npm run check`.

## License

[MIT](LICENSE), copyright the War Table contributors.

## Disclaimer

War Table is a fan-made tool and is not affiliated with or endorsed by Grinding Gear Games.
