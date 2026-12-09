# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Newcomer guide website for Rotary Club Lahti International, starting with Lahti (Lahti Lab/LUT) as the first city. The key design goal is that adding a new city/university should require as little code as possible — ideally just a new content folder. Must be fully mobile responsive.

## Commands

Requires Node >= 22.12.0.

- `npm run dev` — dev server at `localhost:4321`
- `npm run build` — static build to `./dist/`
- `npm run preview` — preview the build

There is no test suite or linter. `npm run build` is the main correctness check: it validates every content file against the schema and renders every page of every city in every language. TypeScript is not a project dependency; to type-check run `npx astro sync` then `npx -p typescript tsc --noEmit -p .`.

## Content

All text lives in `src/content/<city>/`, loaded as Astro content collections (`src/content.config.ts`):

```
src/content/lahti/city.json           name, languages (first = default), stats, to-do tasks, daily tiers
src/content/lahti/daily.json          pool of daily tasks: id, tier, set
src/content/lahti/<lang>/site.json    strings used on every page (club, nav, menu labels), page descriptions, 404 text
src/content/lahti/<lang>/home.json
src/content/lahti/<lang>/progress.json
src/content/lahti/<lang>/daily.json   text of every daily task, keyed by id
src/content/lahti/<lang>/{students,living,meet}.json
```

- Schemas are in `src/lib/schema.ts` and are strict: unknown keys fail the build. When adding a field, add it to the schema and to every language's file. Component prop types are inferred from these schemas (`HomeCopy`, `InfoCopy`, ...).
- `src/lib/content.ts` loads entries; a missing file throws with the expected path, and `loadProgress` checks that every task/group in `city.json` has text in `progress.json`.
- Info-page topics use the short format (ROADMAP.md "Content format"): `summary`, then `steps` (numbered) or `facts` (bullets, max 5), optional chips `need`/`cost`/`time`, and `source` (the "Official source" button; no date is shown, the date a source was checked is logged only in SOURCES.md), rendered by `TopicContent.astro`. A topic with a `summary` must have a `source`, so the build enforces D10. `body` is for longer text only; blank lines (`\n\n`) split paragraphs. `terms` (`[{ term, meaning }]`) shows words or phrases with the term in bold next to its meaning (Useful Finnish phrases, sauna words, bin labels); grouped lists go in `sections`, one group each. Every topic needs a `summary`, `body` or `sections`: there are no "coming soon" placeholders, so an unwritten topic stays out of the file.
- `links` entries are either external (`{ label, url }`, opens in a new tab) or another page of the site (`{ label, page, topic? }`). `topic` is the target topic's optional `id`; `loadInfo` in `content.ts` fails the build if no topic has that id.
- Daily tasks (D22): the pool is numbered sets of three, one `easy`/`medium`/`hard` task each, and a day offers one set; a task is `{ id, tier, set }`. `city.json` `daily.xp` holds the XP of each tier (`daily.perDay` is deprecated, read only by the backend until it switches to sets). The schema fails the build if a set has two tasks of one tier, and `loadDailyPool` if a task lacks text in any language; a set missing a tier only warns. To add or replace tasks in bulk, fill a CSV with the columns `id,set,tier,en_label,en_hint,fi_label,fi_hint` (template: `scripts/daily-placeholder.csv`) and run `node scripts/import-daily.mjs tasks.csv` (merges by id; `--replace` makes the pool exactly the CSV, `--city <id>` for another city), then `npm run build`. The build and dev server read only the JSON files, never the CSV, so a CSV change shows up only after the import. Lahti's pool is 150 tasks in 50 sets (50 per tier), and its CSV is `scripts/daily-expanded.csv`. The site shows one set a day, so to check the whole pool open `/dev/<city>/daily` under `npm run dev` (`src/pages/dev/[city]/daily.astro`): it shows every set with all languages side by side, plus incomplete sets, empty hints and the set logged-out visitors see today. It is dev only and not in the build. Ids starting `placeholder-` are stand-ins to be replaced. Ticking a daily task needs an account (D17): logged out, `DailyTasks` shows them without checkboxes and with a login line.
- Languages must match: `checkParity` in `content.ts` (called from the page route) compares every language's files with the default language and fails the build if a section, topic, task, field or list length differs, or if an `id`/`page`/`topic`/`hash`/`icon`/`tone` value differs. When you add or remove anything in one language, do the same in the others. Finnish source links are the Finnish version of the official page where one exists (SOURCES.md "Finnish versions"); never invent a URL.
- UI strings are per city (not shared) because Finnish inflects place names (Lahti → Lahdessa), so `{city}` templating doesn't work.

## Routing

A single route, `src/pages/[city]/[...path].astro`, generates all pages from `getStaticPaths()` over cities × languages × `PAGES` (`src/lib/pages.ts`). The default language has no prefix (`/lahti/living`); others do (`/lahti/fi/living`). Always build links with `pageUrl(loc, page)` from `src/lib/pages.ts`. `src/pages/index.astro` redirects to `/lahti`. Language switching is plain links, not client state.

`src/pages/404.astro` is the one 404 page for the whole site (first city, default language, plus a line in each other language). SEO: `Base.astro` writes the description (site.json `meta.description`, one per indexed page), Open Graph tags, hreflang alternates with `x-default`, and `noindex` on login, register and 404. Absolute URLs need the site's address: `SITE_URL=https://... npm run build` sets `site` in `astro.config.mjs`, which adds canonical links and og:url, the Sitemap line in `robots.txt` (`src/pages/robots.txt.ts`) and `sitemap.xml` (`src/pages/[file].xml.ts`); without it those are left out.

## Rendering

- `src/layouts/Site.astro` wraps every city page: `Base.astro` (html `lang`, hreflang alternates, fonts, global CSS) + `Header` island + footer.
- Info pages (`InfoPage.astro`) are static Astro; topics use `<details>`. The only script opens the topic a link points to (`#topic-id`), so links like Home's emergency line (home.json `emergency`, to Living `#emergency`) land on an open topic.
- React islands (`client:load`): `Header`, `Home`, `Progress`. Each receives only its own slice of content as props. Home is a small dashboard (stat tiles, today's daily tasks, the next to-do task), so it also gets the progress copy (`p`) and site strings (`t`); its own strings are in home.json `dashboard`. `StatTiles.tsx` and `DailyTasks.tsx` are shared by Home and Progress.
- Checklist progress is shared across islands via a module-level store in `src/lib/progress.ts` (`useProgress`, `useSyncExternalStore`) persisted to `localStorage` key `progress:<cityId>`. Daily-task ticks and their XP are in `daily:<cityId>` only for a logged-in user while `USE_MOCK_API` is true; logged out they give no XP.
- Today's daily tasks are not in the HTML: the build can't know the date. `useDaily` fetches the pool for the page's language from the static endpoint `src/pages/data/[city]/[lang]/daily.json.ts` after hydration (it holds the texts). Logged out it shows `setOfTheDay` (by date, the same for everyone); logged in with the mock, `nextSet` picks the user's next set and `daily:<cityId>` remembers it (both pure functions in `src/lib/daily.ts`; the rule is written out in API.md "Daily sets"); logged in with the real API, the server's `/daily` says what is offered and done. `pickDaily` at the bottom of daily.ts is the deprecated D16 offer, kept only for the backend. `DailyTasks.tsx` renders them. There are no levels, only the XP total (D19). Home's stage picker uses `stage:<cityId>`. All are TODO to move to a PostgreSQL-backed API.
- The streak is read only through `useStreak()` in `src/lib/streak.ts`, which returns 0 until the backend provides it (API.md "Progress"); at 0 the UI shows `ui.streakStart` instead of a number.
- XP = to-do task XP + daily task XP (`useProgress().xp`). The league on the Progress page (`src/lib/league.ts`, `useLeague`) ranks users by it and shows the top 50 plus the user's own row (D21); until the backend has the endpoint it shows invented `MOCK_PLAYERS` plus the logged-in user, behind `USE_MOCK_API` from `src/lib/auth.ts`.

**Styling.** Single global stylesheet `src/style/site.css`. Components use plain class names, no CSS modules or framework.

## Planning files

All planning files are in `documentation/` (with this file, IDEAS.md and RCLI_FEEDBACK.pdf). `ROADMAP.md` holds the phases, dates and task split (Rolands: frontend, Timofei: backend + DB). `DECISIONS.md` holds the decisions made and the open ones. `SOURCES.md` lists every content source; log new ones there. `API.md` is the draft API contract with the backend. Read ROADMAP.md and DECISIONS.md before planning work, and follow the content format and automation rules in ROADMAP.md.
