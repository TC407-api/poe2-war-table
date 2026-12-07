# Security

War Table is a planner that many players may open every day, so we treat security as part of
the product.

## What War Table will never do

- It never asks for your Path of Exile account name, password, session cookie (`POESESSID`),
  OAuth token or any other credential. If a site calling itself War Table asks for one, it is
  not War Table.
- It has no login and no accounts.
- It never asks you to download or run anything. It is a website.
- It never reads the game client or its files, and never calls Grinding Gear Games' internal
  site APIs.
- It loads no third-party scripts, ads or trackers.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private reporting
instead: open the repository's **Security** tab and choose **Report a vulnerability**
(https://github.com/TC407-api/poe2-war-table/security/advisories/new).

Tell us what you found, how to reproduce it and what an attacker could do with it.

## How the project protects itself

- Share links are untrusted input. A link is size-limited, checked against a schema and never
  rendered as HTML.
- Every link stored in the game data must be an `https` URL.
- A short link stores only the plan you shared (the same text as the long link) and its patch
  id. Nothing about you is stored. Creating short links is capped per hour, and an existing
  short link is never overwritten.
- Every page is served with a content security policy and cannot be framed by another site.
- Dependencies are installed from the committed lockfile, and Dependabot proposes updates.
- CI runs on GitHub-hosted runners with a read-only token and no secrets, and its actions are
  pinned to exact commits.
- Secret scanning and push protection are on for this repository.
