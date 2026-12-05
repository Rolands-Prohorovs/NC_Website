# Decisions

Short log of decisions and why. Newest at the bottom of each list.

## Made
- **D1: Astro + React.** Astro renders static pages (fast, works without JS); React only for interactive parts (header, home stage picker, checklist).
- **D2: Content in JSON per city and language** (`src/content/<city>/<lang>/`). Adding a city should need no code. Customer asked for maximum automation.
- **D3: UI strings per city, not shared.** Finnish inflects place names (Lahti -> Lahdessa), so `{city}` templating doesn't work.
- **D4: One dynamic route** generates all cities x languages x pages.
- **D5: Split work: Rolands frontend, Timofei backend + database.** Separate theses about each part.
- **D6: Accounts are minimal: nickname + password.** Agreed with customer. Used only for streak, XP and maybe a league.
- **D7: Business logic lives in the backend**, so a future mobile app can reuse it (Miro: "Keep in mind").
- **D8: Hosting on the Rotary club's existing hosting subscription**; the domain is bought separately (not paid by us).
- **D9: Gamification.** Tasks are light, fun settling-in activities. When all to-do tasks are done the user gets a badge. Agreed with the customer. Task ideas: Rolands + Rotary club members. *Updated by D11:* the streak no longer ends at the badge, because daily tasks keep it going.
- **D10: Every fact has a source**, logged in `SOURCES.md` and linked from the topic. Used for review, testing and the thesis.
- **D11: Two kinds of tasks.** (1) A to-do list of ~17 near-essential settling-in tasks (the Progress page): done once, badge when all are done, works without an account. (2) Later: daily tasks, 3 offered per day from a pool, each with its own XP, need an account. Only daily tasks give XP. *Changed by D15: to-do tasks give XP too, and the list is 8 must-do tasks.* A streak day = one daily task done, or a to-do task ticked for the first time. Daily tasks can't be un-ticked after their day. Task definitions (ids, text, XP) live in content files; the backend reads ids/XP from them and stores only state. Details in `API.md`.
- **D12: Auth basics.** Session cookie (bearer token later for an app); nickname 3 to 20 chars `a-z A-Z 0-9 _ -`, case-insensitive unique; password min. 8 chars, no other rules, bcrypt.
- **D13: Mandatory to-do tasks.** *Replaced by D15.* Each to-do task in `city.json` has `mandatory: true/false`: true only if it is legally or practically required for a newcomer (documents, insurance, address registration, bank...). The Progress page shows a "Mandatory" badge, lists mandatory tasks first in each group, and counts mandatory progress separately. Daily tasks are shown above the to-do list; until the backend exists they are a fixed list per city whose ticks reset at local midnight (API.md).
- **D14: Account UI = two pages + a header menu, no profile page.** Separate `/login` and `/register` pages (no modal: they work with password managers, can be linked to with `?next=`, and need no JS-heavy overlay). The header always shows "Log in" (on phones next to the burger, not hidden in the menu); when logged in it shows the nickname with a small menu (Progress, Log out). No profile page in v1; "Delete account" will go into that menu with the privacy page.
- **D15: To-do list = must-dos only; XP from both kinds of tasks; league of all users** (Rolands, 2026-11-13). Replaces D13 and changes D11.
  - The to-do list holds only what a Lahti newcomer almost certainly has to do (DVV registration, housing, bank...), so there is no `mandatory` flag, badge or separate counter. The list is as long as there are such tasks (8 now, was 17); the "nice to do" ones (sauna, second-hand shop, events...) were removed.
  - To-do tasks give XP as well as daily tasks (D11 said only daily tasks do).
  - 3 daily tasks, not 5. Still a fixed list per city until the backend offers 3 from a pool.
  - League: all users with an account, ranked by total XP, shown on the Progress page. No opt-in (API.md used to say opt-in), so the privacy page must say that nickname and XP are public. Until the backend has the endpoint the table shows invented mock players (`src/lib/league.ts`).
- **D16: Daily tasks come from a tiered pool; everyone gets the same 3 per day** (Rolands, 2026-11-14). Replaces the "3 fixed daily tasks" part of D15 and answers API.md Q9.
  - Pool of about 300 tasks per city in three tiers: easy = 5 XP, medium = 10 XP, hard = 15 XP. A day offers 1 easy + 1 medium + 1 hard (max. 30 XP a day). The tier -> XP map and the per-day quota are in `city.json` (`daily`); a task definition is only id + tier (`src/content/<city>/daily.json`), texts are per language (`<lang>/daily.json`). The 8 to-do tasks and their XP are unchanged.
  - The offer is the same for everyone in a city on the same day: a pure function of city + date + pool, with no repeats within a tier until that tier's pool has been used (`pickDaily` in `src/lib/daily.ts`, written out in API.md "Daily offer algorithm"). Why not random per user: nothing to store, a reload or second device shows the same tasks, and people can talk about "today's tasks".
  - Until the backend owns it (D7) the browser picks the tasks after the page has loaded, from a static JSON file per city and language, using the device's local date. The pool is not embedded in the pages.
  - The real tasks are still to be written (Rolands, EN + FI, imported from a CSV with `scripts/import-daily.mjs`); until then the pool is 9 placeholders with ids starting `placeholder-`. *Updated 2026-12-05:* the placeholders are replaced by the 43 tasks from the RCLI feedback (`RCLI_FEEDBACK.pdf`: 19 easy, 18 medium, 6 hard), EN + FI.
- **D17: Ticking a daily task needs an account; ticks and daily XP are stored by the backend** (Rolands, 2026-12-05). Confirms the "need an account" part of D11 and closes the open point in API.md about importing daily XP on login.
  - Three parts, three places. Task definitions (ids, tiers, texts) stay in the content files: the build checks them in every language, and new tasks or cities need no database change. Today's offer is computed (D16), so nothing is stored for it. Ticks and XP are stored by the backend (`daily_done`), because XP ranks the public league (D15) and anything kept in localStorage can be changed in the browser.
  - Logged out: today's tasks are shown (picked in the browser with the device's date) without checkboxes, with a "Log in" line under them. They give no XP, and nothing about daily tasks is imported on login. The to-do list still works without an account (D-open-1).
  - Logged in: the backend's day (Helsinki time) and offer are used. While the API is mocked (`USE_MOCK_API`), the mock keeps the logged-in user's ticks on the device instead.
  - Why not let guests tick and import on login: importing device XP would let anyone give themselves league XP. Importing only today's ticks (checked against today's offer) would be safe but adds code on both sides for little gain.

## Open
- **D-open-1: Is an account required?** Proposal: no. Progress works without an account (stored on the device). An optional account (nickname + password) saves it to the server and enables the league. Fewer people forced to sign up, less personal data, and the backend is still fully needed. Decide with Timofei + customer.
- **D-open-3: "Information depending on the user's location."** With one city in v1, location detection adds nothing. Proposal: v1 = city in the URL; geolocation picks the nearest city once there are several.
- **D-open-4: Content for a future mobile app.** Content is JSON at build time. If the app comes, the backend could serve the same JSON. No work needed now; keep the JSON clean.
- **D-open-5: Forgotten password** with no email: accept "make a new account", or add an optional recovery code at sign-up.
