# Roadmap: Lahti newcomer guide (coding)

Owner of this file: Rolands. Update it when plans change; Claude Code reads it for context.
Thesis-writing roadmap is kept separately.

## Fixed dates
| Date | What |
|---|---|
| Nov 11 | Customer meeting |
| Nov 19 | Progress presentation to the whole Rotary club |
| ~every 2 weeks | Customer meetings (after Nov 19: ~Dec 3, Dec 10, ~Dec 17, January) |
| Dec 10 | Customer meeting: name Townie, domain www.townie.fi (D23), many badges (D24), new header logo + footer (D25) |
| **Dec 17** | **Feature freeze**: all features done |
| January | Testing, security review, hosting, domain |
| **February** | Launch for Lahti: real users |

Capacity: Rolands ~10 h/week -> about 65 h until Dec 17. Scope has to fit that.

## Who does what
- **Rolands: frontend.** Pages, content, design, mobile, account UI, connecting the frontend to the API.
- **Timofei: backend + database.** Node.js + TypeScript API, PostgreSQL, accounts, XP/streak logic, API proxy for live data.
- The contract between the two is the **API spec** (endpoints + JSON shapes). Agree it early; the frontend builds against a mock until the real API exists.

## Status
Done (step 1): pages, routing, localization EN/FI, hamburger menu, multi-city content structure, schema validation.

## Phase A: Nov 2 to Nov 11 (customer meeting) ~10 h
Goal: show the new content format on one real page.
- [x] Design the "short format" for a topic (see Content format below) and add it to `schema.ts`
- [x] Living in Lahti page: rewrite in the short format with official sources (EN). Start from the content already there; main reference: City of Lahti Newcomer's Guide (see SOURCES.md). Done for 12 of 25 topics; the rest have no official source yet (SOURCES.md "Needs a source")
- [x] Log every source used in `SOURCES.md`
- [x] Add `source` + `checked` (date) to topics; show "Official source / checked <date>" in the UI. Changed 2026-11-24: the `checked` dates were removed from the content and the UI; the button stays and the dates are kept only in SOURCES.md
- [ ] With Timofei: first draft of the API spec (auth, progress, streak, XP). Draft 2 is in `API.md`; Q4, Q7, Q10 answered 2026-12-05 (D18, D19, D21)
- [ ] Find out what the Rotary club's hosting supports (see Risks), ask at the meeting if unknown

## Phase B: Nov 11 to Nov 19 (Rotary presentation) ~10 h
Goal: the whole site looks like the finished product, on a phone.
- [x] Students + Meet people: short format + sources (EN). **All three info pages (Students, Living, Meet people) marked done by Rolands 2026-12-09.** Students done 2026-11-06 (10 topics, new structure). Meet people: the Rotary Club Lahti International section (3 topics, EN + FI) is in the short format with rcli.fi as source since 2026-11-15; 2026-12-09: Clubs and organisations (student associations, hobbies, Multi-Culti, Meet a Local Friend) and Events (where to find events, IHL Morning Clubs, student events) rewritten in the short format with sources, EN + FI. Later the same day "How Finns communicate" was rewritten with InfoFinland and eLAB as sources (to be verified by Rolands) and got the Culture, etiquette and Useful phrases topics moved from Living; Living "Finnish life" (Sauna, Weather, First winter, House rules and recycling) is now in the short format with InfoFinland sources. Phrases and glossaries use the new `terms` field (term in bold + meaning)
- [x] Finnish: catch up and translate the new content. Done 2026-11-14: fi/living and fi/students have the same sections, topics and fields as en, with Finnish source links where they exist (SOURCES.md "Finnish versions"). The build now fails if a language drifts from the default one (`checkParity` in `src/lib/content.ts`). Wording still needs a read-through by a native speaker
- [x] Fill or cut the "coming soon" topics. Cut 2026-11-14: every empty topic and the placeholder feature itself are gone (the schema now rejects a topic without content). Meet people is still thin: 3 sourced Rotary topics (2026-11-15) and 5 long-text topics with no sources yet
- [x] Home page redesigned as a small dashboard (stats, today's daily tasks, next to-do task), 2026-11-14
- [ ] Mobile pass on real phones
- [ ] Demo script for the 19th: open on a phone, pick a stage, follow the first step, tick a task
- [ ] Draft list of fun/settling-in tasks; at the Rotary meeting, ask members for task ideas

## Phase C: Nov 19 to Dec 17 (feature freeze) ~40 h
- [ ] Styling and colours (Miro step 4): final visual design
- [ ] Progress page logic: streak and badges. Since 2026-12-10 there will be several badges (D24; examples: to-do list done, first 20 daily tasks, all daily tasks); the rules and look are still to be written by Rolands (D-open-7), then agreed with Timofei in API.md. The single badge of D20/D22 is not built further. Levels removed 2026-12-05 (D19), the XP tile shows only the total. League: top 50 + your own row (D21), done against the mock 2026-12-05. Streak shows 0 with an empty state until the backend sends it (`useStreak()` in `src/lib/streak.ts`, 2026-11-14)
- [x] Daily tasks system (D11, D16): tiered pool in content (easy 5 / medium 10 / hard 15 XP), "today's 3" picked from it (same for everyone, seeded by city + date), ticks and XP on the device. Done 2026-11-14 with a pool of 9 **placeholder** tasks. Changed 2026-12-05 to sets of three, one set a day per user (D22, API.md "Daily sets"), against the mock; Timofei's backend still has the old `pickDaily`/`perDay` and needs to switch
- [ ] Write the real daily task pool (~300, EN + FI) and import it: `node scripts/import-daily.mjs tasks.csv --replace`. 2026-12-05: the 43 tasks from the RCLI feedback (19 easy, 18 medium, 6 hard) replaced the placeholders; the Finnish needs a native read-through, and `pipolatka` and `kortteliliiga` have no hint yet. They form 19 sets (D22): 13 sets still need a hard task (sets 7 to 18) and set 19 a medium and a hard one. 2026-12-07: 150 tasks imported from `scripts/daily-expanded.csv` (50 per tier, 50 complete sets); check them all at `/dev/lahti/daily` under `npm run dev`. Still open: a native Finnish read-through, hints for `pipolatka` and `kortteliliiga`, 26 tasks with a place, price or fact to check and log in SOURCES.md (D10), and 35 tasks involving strangers that need a safety hint (both lists: `scripts/daily-expanded-notes.md` in commit 3176646)
- [x] Daily tasks need an account (D17), 2026-12-05: logged out they are shown without checkboxes and with a "Log in" line; logged in, `useDaily` uses `GET/PUT/DELETE /api/cities/:city/daily` once `USE_MOCK_API` is false. Needs those 3 endpoints from Timofei
- [x] ~~Mandatory to-do tasks (D13)~~ removed 2026-11-13 (D15): the to-do list now holds only must-do tasks (8), no badge or separate counter
- [x] League UI on the Progress page (D15): all users ranked by XP (to-do + daily). Done 2026-11-13 against **mock** players (`src/lib/league.ts`); needs `GET /api/cities/:city/league` from Timofei
- [ ] Final task list (incl. ideas from the Rotary meeting), EN + FI
- [x] Account UI: register / log in / log out with nickname + password; progress works without logging in (D-open-1). Done 2026-11-11 against a **mock** API (`src/lib/auth.ts`, users in localStorage, `USE_MOCK_API`); `/login` + `/register` pages, header Log in button / account menu (D14). Progress import on login is a stub until the real API exists
- [ ] Connect frontend to Timofei's API (mock -> real), migrate localStorage progress into the account on first login
- [ ] Live data: bus journey planner / stops via backend proxy (see Automation)
- [ ] Automated source-link checker in the build (flags dead official links)
- [ ] Basic accessibility (contrast, keyboard, alt text) and SEO (titles, descriptions). SEO and a 404 page done 2026-12-05: a description per page (EN + FI, Finnish to be read by a native speaker), Open Graph tags, hreflang + x-default, noindex on login/register/404, robots.txt, sitemap.xml and canonical links once `SITE_URL` is set. Still to do: page titles and og:site_name with the name Townie (chosen 2026-12-10, D23), a 1200x630 og:image in the styling step
- [ ] Privacy page (what is stored, why, how to delete the account)
- [ ] Remove the Rotary logo from the top left of the header (D25); add the site's own logo when it arrives
- [ ] Footer on every page: Rotary Club Lahti International logo + developer names, Rolands Prohorovs and Timofei Smyshlaiev (D25)

## Phase D: January: testing and launch prep
- [ ] Test with real newcomers (5 people is enough), fix what confuses them
- [ ] Security review together with Timofei (passwords hashed, rate limiting, HTTPS, input validation)
- [ ] Deploy to the Rotary hosting, buy the domain www.townie.fi (D23, ~EUR 12.90/yr). Build with `SITE_URL=https://www.townie.fi npm run build`; make `townie.fi` without `www` redirect to it (canonical links and sitemap need it); make the host serve `/404.html` for unknown addresses (Apache: `ErrorDocument 404 /404.html`); check whether it redirects `/lahti/living` to `/lahti/living/`, because canonical links have no trailing slash
- [ ] Customer verifies all content
- [ ] Short handover doc: how to add a city / edit content

## Content format (proposal)
Nobody reads walls of text. Each topic becomes:
- **one-line summary**: the answer in one sentence
- **steps or key facts**: 2 to 5 short bullets
- **official source** button (the date it was checked is logged in SOURCES.md, not shown on the site)
- optional chips: "what you need" (passport, residence permit...), cost, time
Longer text only where it really helps (culture, etiquette).

## Automation: "nobody should have to maintain this"
Rule: copy only stable facts; link to the official page for anything that changes; fetch live data where an API exists.
| Information | How |
|---|---|
| Bus routes, stops, timetables, journey planning | Digitransit routing API (covers the Waltti region incl. Lahti/LSL). Needs a free API key, so call it **through the backend**, never from the browser |
| Airport -> Lahti, trains | Deep link into a journey planner (zero maintenance) |
| Ticket prices, office opening hours, DVV/Kela/bank steps | No API: short summary + link to official page (checked date logged in SOURCES.md) |
| Broken official links | Build-time link checker |
| Weather / daylight for the winter section (nice to have) | FMI open data |

## Risks
1. **Hosting.** The Rotary site may be on shared hosting (often PHP/WordPress only). A Node.js backend + PostgreSQL needs Node support or a VPS (Miro note: ~EUR 5.87/month). Check before Timofei builds anything host-specific.
2. **Accounts = security work.** Kept as small as possible: nickname + password, no email, so there is no password reset. Decide what happens when someone forgets their password.
3. **Content correctness.** Current text is AI-drafted; everything must get an official source before launch.

## Ideas (not decided)
Parked ideas: not planned, not promised to the customer. Decide later whether to build them.
- **Tips page or section** (added 2026-11-05). A page, or a section on an existing page, with short practical tips for newcomers.
  - Step 1: tips written by us, stored in the content JSON like the other content (frontend only).
  - Step 2 (maybe): users add their own tips and share them with others. Needs the backend (Timofei) and accounts, plus moderation (approve before showing, or report button) because it is public user content. Also check EN/FI handling and GDPR (who wrote it, deleting it).
