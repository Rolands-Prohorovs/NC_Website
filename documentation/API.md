# API spec (draft 2)

Contract between the frontend (Rolands) and the backend (Timofei). Status: **draft for discussion**.
Answered questions are marked **(agreed)**, still-open ones **Q**. Based on DECISIONS.md D6, D7, D9,
D11, D12, D15, D16, D-open-1 and D-open-5.

## Basics
- Base path: `/api`, JSON in and out, UTF-8.
- One API for all cities. City-specific routes have `:city` (`lahti`), the same id as `src/content/<city>/`.
- Errors: HTTP status + `{ "error": { "code": "nickname_taken", "message": "..." } }`.
  `code` is stable and the frontend maps it to translated text; `message` is for debugging only.
  A body of the wrong shape (e.g. `done` that isn't a list) is `400 invalid_request`.
- Dates: `YYYY-MM-DD` for calendar days (streaks), ISO 8601 with timezone for timestamps.
  Streak days are counted in Finnish time (`Europe/Helsinki`).
- **Auth transport (agreed, Q1):** an httpOnly, Secure, SameSite=Lax session cookie, since the site
  and API share a domain. A future mobile app (D-open-4) can use a bearer token from the same
  login endpoint.

## Accounts (D6: nickname + password, no email)
| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{ nickname, password }` | `201` + `User`, logged in |
| POST | `/api/auth/login` | `{ nickname, password }` | `200` + `User` |
| POST | `/api/auth/logout` | none | `204` |
| GET | `/api/me` | none | `200` + `User`, or `401` |
| DELETE | `/api/me` | `{ password }` | `204`; deletes the account and all progress (privacy page). `401 not_logged_in` without a session, `403 wrong_credentials` for a wrong password |

```json
// User
{ "nickname": "moomin42", "createdAt": "2026-11-20T14:03:00+02:00" }
```

- Nickname (agreed, Q2): 3 to 20 chars, `a-z A-Z 0-9 _ -`, unique case-insensitively.
- Password (agreed, Q3): min. 8 chars, no other rules; hashed with bcrypt. bcrypt ignores
  everything after 72 bytes, so the max is 72 bytes (`weak_password` above that too).
- Rate limit on login/register (10 tries / 15 min per IP + nickname): `429 too_many_attempts`.
- Error codes: `nickname_taken`, `invalid_nickname`, `weak_password`, `wrong_credentials`
  (same code for an unknown nickname and a wrong password), `not_logged_in`.
- **Forgotten password (agreed, Q4, D18):** no reset and no recovery code. The user makes a new
  account; the login page says so. No endpoint needed.

## Progress (D9, D11, D15, D-open-1)
Two kinds of tasks (D11, D15):
- **To-do list**: the few things nearly every newcomer has to do (8 for Lahti: documents,
  housing, insurance, keys, phone number, university email, DVV, bank), defined in `city.json`
  (ids, XP) + `<lang>/progress.json` (text). Done once, can be un-ticked any time. Works without
  an account (stored on the device). **Each gives XP (D15).**
- **Daily tasks**: 3 per day from a pool, one easy (5 XP), one medium (10 XP), one hard
  (15 XP), the same for everyone in the city (D16). Ticking them needs an account (D17):
  logged out, the frontend only shows today's tasks.

XP from both kinds adds up to one total per user and city, which ranks the **league** (below).

The frontend only sends "task done / not done"; **XP, streak, badge and the daily offer are
calculated by the backend** (D7), so a future app gets the same rules.

**Where definitions live (agreed, Q5):** task ids, text and XP values are content
(`src/content/<city>/`: `city.json` for the to-do list and the daily tiers, `daily.json` for
the daily pool), so translations and new cities need no database changes. The backend
reads the ids and XP values from the same files: same repo, or copied at deploy.
It never needs the text.

### To-do list
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/cities/:city/progress` | none | `200` + `Progress` |
| PUT | `/api/cities/:city/todo/:taskId` | none | `200` + `Progress`; marks done |
| DELETE | `/api/cities/:city/todo/:taskId` | none | `200` + `Progress`; un-ticks |
| POST | `/api/cities/:city/todo/import` | `{ "done": ["sim", "keys"] }` | `200` + `Progress` |

- `import` is called on login: it merges the device's ticks into the account (union,
  nothing is removed), then the frontend clears localStorage. Repeating it is harmless (the
  frontend currently calls it after every login). Imported ticks don't count as
  streak days (we don't know when they happened).
- `import` skips ids that are not in `city.json` (old or renamed tasks still stored on a device),
  so an old device can't make every login fail. `done` must be a list of at most 100 strings,
  otherwise `400 invalid_request`.
- All to-do and progress endpoints need a session: `401 not_logged_in` without one.
- Unknown `:city` or `:taskId`: `404 unknown_city` / `404 unknown_task`.
- `PUT` and `DELETE` can be repeated: ticking a ticked task or un-ticking an un-ticked one is a
  no-op that returns `Progress`.
- There is no `mandatory` flag any more (D15 replaced D13): every to-do task is a must-do.
- To-do XP: ticking adds the task's XP (from `city.json`), un-ticking removes it again, so
  ticking and un-ticking can't farm XP. Imported ticks give XP too.
- The badge needs daily tasks as well as the to-do list, see "Badge" under Progress below.

### Daily tasks (D16, D17)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/cities/:city/daily` | none | `200` + `Daily` |
| PUT | `/api/cities/:city/daily/:taskId` | none | `200` + `Progress`; completes it, adds its XP |
| DELETE | `/api/cities/:city/daily/:taskId` | none | `200` + `Progress`; same day only, removes the XP again |

```json
// Daily
{
  "day": "2026-11-20",
  "offered": [
    { "id": "say-moi", "tier": "easy", "xp": 5 },
    { "id": "library-card", "tier": "medium", "xp": 10 },
    { "id": "walk-harbour", "tier": "hard", "xp": 15 }
  ],
  "done": ["library-card"]
}
```

- **The pool (D16).** Each city has a pool of daily tasks (about 300 planned for Lahti) in three
  tiers. Definitions are `src/content/<city>/daily.json`: `{ "tasks": [{ "id", "tier" }] }`, no
  per-task XP. `city.json` holds the rest in one place:
  `"daily": { "xp": { "easy": 5, "medium": 10, "hard": 15 }, "perDay": { "easy": 1, "medium": 1, "hard": 1 } }`.
  A task's XP is `daily.xp[tier]`; a day offers `daily.perDay[tier]` tasks of each tier (3 tasks,
  max. 30 XP a day). Texts are in `<lang>/daily.json` and the backend never needs them.
- **Everyone in a city gets the same tasks on the same day** (Q9, answered by D16): the offer is
  a pure function of city + date + pool, see "Daily offer algorithm" below. Nothing has to be
  stored per user to make a reload or another device show the same tasks. The user may complete
  all of them.
- All three endpoints need a session: `401 not_logged_in` without one (D17). There is no import
  for daily tasks: logged out they can't be ticked, so a device has nothing to send.
- PUT/DELETE on a task that isn't in today's offer: `409 not_offered_today`. This covers
  "can't un-tick after the day has passed": yesterday's tasks are no longer offered.
- XP is stored with each completion (the tier's XP at that moment), not recalculated from the
  pool, so changing the XP of a tier later doesn't change anyone's past XP.
- **What the frontend does** (`useDaily` in `src/lib/progress.ts`). The texts always come from
  a static file per city and language (`/data/<city>/<lang>/daily.json`); `offered` is matched
  to it by id, and an offered id with no text is left out.
  - Logged out: the browser runs the algorithm itself (`pickDaily` in `src/lib/daily.ts`) with
    the **device's local date** and shows the tasks without checkboxes, plus a "Log in" line.
    No ticks, no XP, nothing stored.
  - Logged in, real API: `GET /daily` and `GET /progress` on load, and `GET /daily` again
    once the Helsinki day has changed. A tick shows at once and is then sent with PUT/DELETE; if
    that fails (e.g. `409` after midnight) the frontend reloads `GET /daily`. The daily part of
    the XP is worked out as `Progress.xp` minus the XP of `Progress.todo.done`, so `xp` must
    stay to-do XP + daily XP.
  - Logged in, mock (`USE_MOCK_API`): the device stands in for the server, localStorage
    `daily:<city>` = `{ "date": "2026-11-20", "done": ["say-moi"], "xp": 35 }` (`date` is the
    device's local day; on any other day nothing counts as done). Deleted with the mock.

#### Daily offer algorithm (D16)
The frontend runs this today; the backend should implement exactly the same steps so the offer
doesn't change for anyone on the day the API goes live. Reference implementation:
`src/lib/daily.ts` (`pickDaily`, pure TypeScript, no browser APIs, can be copied as is).

Input: the city id (`"lahti"`), the calendar date `YYYY-MM-DD` (backend: today in
`Europe/Helsinki`), the pool, and `perDay`. For each tier, in the order easy, medium, hard:

1. `tasks` = the pool's tasks of this tier, **sorted by id** (plain ascending byte order; ids
   are `a-z 0-9 -` only). The order in the content file must not matter.
2. `count = min(perDay[tier], tasks.length)`. If it is 0, the tier offers nothing. So a pool
   smaller than the quota simply offers all it has, every day.
3. `day` = whole days from 1970-01-01 to the date (`2026-11-14` -> `20771`).
4. `daysPerRound = floor(tasks.length / count)`, `round = floor(day / daysPerRound)`,
   `slot = day mod daysPerRound`.
5. Shuffle `tasks` with the seed `hash32(city + ":" + tier + ":" + round)`, e.g.
   `"lahti:easy:6923"`:
   - `hash32` = 32-bit FNV-1a over the bytes of the string (offset basis `0x811c9dc5`, prime
     `0x01000193`, all arithmetic modulo 2^32).
   - Random numbers = **mulberry32** seeded with that hash. Each call:
     `a = (a + 0x6D2B79F5) mod 2^32; t = a; t = imul(t xor (t >>> 15), t | 1);`
     `t = t xor (t + imul(t xor (t >>> 7), t | 61)); result = ((t xor (t >>> 14)) >>> 0) / 2^32`
     (`imul` = 32-bit multiplication, `>>>` = unsigned shift).
   - Fisher-Yates from the end: `for i = n-1 down to 1: j = floor(random() * (i + 1)); swap(i, j)`.
6. The tier's offer = items `slot * count` to `slot * count + count - 1` of the shuffled list.

The offer is the three tiers' results one after the other.

Why this way: within a round each task of a tier is offered at most once, so nothing repeats
until the whole tier has been used; then the next round reshuffles with a new seed. Known and
accepted: (a) if `count` doesn't divide the tier's size, the left-over `tasks.length mod count`
tasks of a round are skipped in that round; (b) the last task of one round can be the first of
the next (two days in a row), about once per round with a chance of `count / tasks.length`;
(c) adding or removing a task of a tier changes that tier's offer from that day on.

Test vectors (`hash32("") = 2166136261`, `hash32("a") = 3826002220`,
`hash32("lahti:easy:4154") = 3937242945`). Pool: easy `e1 e2 e3 e4 e5`, medium `m1 m2 m3 m4`,
hard `h1 h2 h3`; city `lahti`:

| Date | perDay 1 / 1 / 1 | perDay 2 / 1 / 0 |
|---|---|---|
| 2026-11-19 | `e4 m2 h2` | `e5 e4 m2` |
| 2026-11-20 | `e2 m1 h1` | `e3 e1 m1` |
| 2026-11-21 | `e5 m3 h3` | `e2 e3 m3` |
| 2027-01-01 | `e4 m4 h2` | `e2 e3 m4` |

- **Q11 (answered by D17):** logged in, the server's `day` (Helsinki) is used. Only logged-out
  visitors see the offer for the device's local date; for someone abroad it can differ for a few
  hours around midnight, which is harmless because they can't tick it.
- `daily_offer` in the suggested storage below is no longer needed for showing the same tasks;
  keep it only if you want a record of what was offered.

### Progress
```json
// Progress
{
  "city": "lahti",
  "todo": { "done": ["sim", "keys", "dvv"], "total": 8 },
  "xp": 60,          // to-do XP + daily XP
  "streak": { "current": 3, "best": 3, "lastDay": "2026-11-20" },
  "badge": { "earnedAt": null, "dailyDays": 37 }
}
```

- **Badge (agreed, D20):** `badge.dailyDays` = the number of different days (Helsinki time) on
  which the user completed at least one daily task; they don't have to be in a row. The badge is
  earned at the first moment that all to-do tasks are done **and** `dailyDays` reaches
  `city.json` `daily.badgeDays` (100 for Lahti). Then `earnedAt` is set and never cleared, even
  if a to-do task is un-ticked later. Un-ticking a daily task on the same day lowers `dailyDays`
  again if it was that day's only one. The frontend reads `badgeDays` from the content to show
  "37 / 100 days".

- **Streak (agreed, Q6):** a streak day is a day (Helsinki time) on which the user completed at
  least one daily task **or** ticked a to-do task for the first time. Only the first tick of a
  to-do task counts, so ticking and un-ticking the same task every day doesn't keep a streak alive.
  The streak no longer ends when the to-do list is done (D9 updated): daily tasks keep it going.
  Until daily tasks exist, the streak can only come from to-do ticks.
- `streak.current` is still shown on the day after `lastDay` (the user can still keep it); it
  drops to 0 once a whole day has passed without activity. `best` is never lowered.
- **No levels (agreed, Q7, D19):** only the XP total is shown, so `Progress` has no `level`.
- **Frontend today:** the streak is always 0. Every place that shows it reads one hook,
  `useStreak()` in `src/lib/streak.ts`, which is where `streak.current` gets plugged in.
- **Un-ticking (Q8, updated by D15):** to-do tasks can be un-ticked any time, which removes
  their XP. Daily
  tasks can be un-ticked only on the same day, which removes their XP and, if it was the day's
  only activity, the streak day.

Suggested storage (Timofei decides): `todo_done(user, city, task_id, first_done_at)`,
`daily_offer(user, city, day, task_ids)`, `daily_done(user, city, day, task_id, xp)`.
XP = sum of `daily_done.xp` + XP of the tasks in `todo_done`; streak days = distinct days in `daily_done` + days of `first_done_at`.

## League (D15)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/cities/:city/league?limit=50` | none | `200` + `League` |

```json
// League
{
  "top": [{ "nickname": "moomin42", "xp": 145, "rank": 1 }, ...],
  "me": { "nickname": "roltik", "xp": 20, "rank": 155 }
}
```

- **All users** with an account are in it, also with 0 XP (no opt-in, D15), highest XP first.
  Equal XP shares a rank (1, 2, 2, 4). Public: readable without logging in. Must be mentioned on
  the privacy page (nickname + XP are public).
- `top` = the first `limit` rows (frontend sends 50, D21). `me` = the logged-in user's own row,
  also when it is in `top`; `null` when logged out. The frontend shows `me` after `top` with a
  dotted line when it isn't among them (agreed, Q10, D21).
- **Until this endpoint exists (frontend only):** `src/lib/league.ts` ranks a few invented
  players (`MOCK_PLAYERS`, same `USE_MOCK_API` switch as auth) together with the logged-in user
  and the XP stored on their device. Logged-out visitors see the table and a "Log in" line.

## Later (not in v1 unless there is time)
- Live bus data proxy (ROADMAP "Automation"): e.g. `GET /api/cities/:city/transit/plan?from=..&to=..`
  forwarding to Digitransit with the server-side API key. Shape to be defined.

## Frontend mock
Until the API exists, the frontend talks to an interface in `src/lib/` with two implementations:
the current localStorage store (also used when logged out) and a `fetch` client for this API.
Switching to the real API should then change only which implementation is used.
