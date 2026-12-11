# API spec (draft 2)

Contract between the frontend (Rolands) and the backend (Timofei). Status: **draft for discussion**.
Answered questions are marked **(agreed)**, still-open ones **Q**. Based on DECISIONS.md D6, D7, D9,
D11, D12, D15, D17 to D22 and D-open-1.

## Changes on 2026-12-05 (for the backend)
Decided by Rolands (DECISIONS.md D18 to D22). **Done in `backend/` on 2026-12-10** (migration
`003_daily_sets_badge.sql`, `GET /daily`, `PUT`/`DELETE /daily/:taskId`, `GET /league`). The
backend no longer imports `pickDaily`, `hash32`, `src/lib/level.ts` or reads `daily.perDay`, so
they can be removed. It does import `nextSet`, `setNumbers`, `tasksOfSet`, `dayNumber` and
`TIERS` from `src/lib/daily.ts`: keep those names. The list as it was:

1. **No levels (D19).** Drop `level` from `Progress` and the `levelOf` import in
   `backend/src/progress.ts`. `src/lib/level.ts` is kept only for that import; delete it after.
2. **Badge (D20, D22).** Move it out of `todo`: `Progress.badge = { earnedAt }`. It is earned
   when all to-do tasks are done **and** a task from every daily set is done, not when only the
   to-do list is done (`awardBadgeIfComplete` / `todo_badge`). See "Progress" below.
   **On hold since 2026-12-10 (D24):** there will be several badges (e.g. to-do list done,
   first 20 daily tasks, all daily tasks). Rules and JSON shape follow once Rolands has written
   them (D-open-7); don't build more for the single badge until then.
3. **Daily tasks are sets, chosen per user (D22).** Replaces the "same 3 for everyone" offer
   (`pickDaily`, `perDay`). `daily.json` tasks now have a `set` number; a day offers one set; each
   user goes through the sets until a task from every set is done. Needs a new table
   (`daily_shown`). See "Daily tasks" and "Daily sets" below; reference: `nextSet` in
   `src/lib/daily.ts`. `pickDaily`, `hash32` and `city.json` `daily.perDay` are kept, marked
   deprecated, only so `backend/src/content.ts` and its tests keep working; once you switch,
   tell Rolands and they are removed.
4. **League (D21).** `GET /league?limit=50` returns `{ top, me }` instead of a list: `me` is the
   logged-in user's own row with their rank, also when it is outside the top 50. Users with
   0 XP are included. See "League" below.
5. **Forgotten password (D18).** No reset and no recovery code: no endpoint needed.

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
- **Daily tasks**: one set a day of three tasks, one easy (5 XP), one medium (10 XP), one hard
  (15 XP), chosen per user from a pool of sets (D22). Ticking them needs an account (D17):
  logged out, the frontend only shows a set of the day.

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

### Daily tasks (D17, D22)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/cities/:city/daily` | none | `200` + `Daily`; the first call of a day chooses that day's set |
| PUT | `/api/cities/:city/daily/:taskId` | none | `200` + `Progress`; completes it, adds its XP |
| DELETE | `/api/cities/:city/daily/:taskId` | none | `200` + `Progress`; same day only, removes the XP again |

```json
// Daily
{
  "day": "2026-11-20",
  "set": 2,
  "offered": [
    { "id": "tap-water", "tier": "easy", "xp": 5 },
    { "id": "market-hall", "tier": "medium", "xp": 10 },
    { "id": "sauna-stranger", "tier": "hard", "xp": 15 }
  ],
  "done": ["market-hall"],
  "sets": { "done": 37, "total": 100 }
}
```

- **The pool is made of sets (D22).** A set is three tasks: one easy, one medium, one hard. They
  don't have to share a topic. Definitions are `src/content/<city>/daily.json`:
  `{ "tasks": [{ "id", "tier", "set" }] }`, `set` a whole number from 1. The build fails if a
  set has two tasks of the same tier; a set missing a tier only gives a warning (it offers the
  tasks it has). A task's XP is `city.json` `daily.xp[tier]` (5 / 10 / 15). Texts are in
  `<lang>/daily.json` and the backend never needs them. `city.json` `daily.perDay` is no longer
  used and will be removed once the backend stops reading it.
- **A day offers one set, chosen per user** (see "Daily sets" below). All three endpoints need a
  session: `401 not_logged_in` without one (D17). There is no import: logged out, daily tasks
  can't be ticked, so a device has nothing to send.
- The user may complete all three tasks of the day's set (max. 30 XP a day). The set counts as
  **done** once at least one of its tasks is completed.
- `set` is `null`, and `offered` empty, once the user has done a task from every set: no daily
  tasks are left (D22). If sets are added to the content later, they are offered.
- `sets.done` / `sets.total`: how many of the pool's sets are done; the badge needs all of them.
- PUT/DELETE on a task that isn't in today's set: `409 not_offered_today`. This covers "can't
  un-tick after the day has passed": yesterday's set is no longer today's. Only `GET /daily`
  chooses the day's set, so PUT/DELETE before the day's first `GET /daily` is `409` too.
  Unknown task id: `404 unknown_task`.
- XP is stored with each completion (the tier's XP at that moment), not recalculated from the
  pool, so changing the XP of a tier later doesn't change anyone's past XP.
- **What the frontend does** (`useDaily` in `src/lib/progress.ts`). The texts always come from
  a static file per city and language (`/data/<city>/<lang>/daily.json`); `offered` is matched
  to it by id, and an offered id with no text is left out.
  - Logged out: the browser shows the **set of the day** for the **device's local date**:
    `sets[dayNumber mod sets.length]` (set numbers sorted ascending, `dayNumber` = whole days
    since 1970-01-01; `setOfTheDay` in `src/lib/daily.ts`). The same for every visitor, without
    checkboxes, plus a "Log in" line. No ticks, no XP, nothing stored.
  - Logged in, real API: `GET /daily` and `GET /progress` on load, and `GET /daily` again
    once the Helsinki day has changed. A tick shows at once and is then sent with PUT/DELETE; if
    that fails (e.g. `409` after midnight) the frontend reloads `GET /daily`. The daily part of
    the XP is worked out as `Progress.xp` minus the XP of `Progress.todo.done`, so `xp` must
    stay to-do XP + daily XP.
  - Logged in, mock (`USE_MOCK_API`): the device stands in for the server, localStorage
    `daily:<city>` = `{ "date": "2026-11-20", "set": 2, "done": ["market-hall"], "doneSets": [1, 2], "xp": 35 }`
    (`date` is the device's local day). Deleted with the mock.

#### Daily sets (D22)
Reference implementation: `nextSet` in `src/lib/daily.ts` (pure TypeScript, no browser APIs).
The backend keeps, per user and city, which set was shown on which day (`daily_shown` below).

On a user's **first `GET /daily` of a day** (Helsinki time):
1. `open` = the pool's set numbers, sorted ascending, without the sets in which the user has
   completed at least one task (on any day).
2. If `open` is empty: no set today (`set: null`, `offered: []`). Nothing is stored, so sets
   added to the content later are picked up.
3. `last` = the set stored for the user's most recent earlier day, if there is one.
4. Today's set = the first number in `open` that is greater than `last`; if there is none, or
   no `last`, the first number in `open`. Store `(user, city, day, set)`.

Every later `GET /daily` that day returns the stored set, so ticking a task doesn't change the
offer. Only days on which the user's daily tasks are loaded count: a day without a visit
doesn't use up a set (the streak still breaks, see "Streak" below).

What this gives: the first round shows every set once, in number order. After it, only the sets
with nothing done come back, round after round, until every set is done; then there are no daily
tasks left. Example with 100 sets: a user who did a task from 55 of them during the first 100
visits gets the other 45 next. A set number that has been removed from the content still works
as `last`: the next higher one follows.

Test (sets 1 to 5): a user who does a task on the days sets 2 and 4 are shown, and on every day
after the first round, is shown `1 2 3 4 5 1 3 5`, then nothing (`set: null`).

### Progress
```json
// Progress
{
  "city": "lahti",
  "todo": { "done": ["sim", "keys", "dvv"], "total": 8 },
  "xp": 60,          // to-do XP + daily XP
  "streak": { "current": 3, "best": 3, "lastDay": "2026-11-20" },
  "badge": { "earnedAt": null }
}
```

- **Badge (agreed, D20, D22):** earned at the first moment that all to-do tasks are done **and**
  the user has completed a task from every set of the daily pool (`Daily.sets.done` =
  `sets.total`). Then `earnedAt` is set and never cleared, even if a to-do task is un-ticked or
  sets are added to the content later. *On hold (D24, 2026-12-10):* replaced by several badges;
  `badge` will become a list once the rules are written (D-open-7).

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
`daily_shown(user, city, day, set)`, `daily_done(user, city, day, task_id, xp)`.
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
- `limit`: whole number 1 to 100, default 50; otherwise `400 invalid_request`. Rows with equal XP
  are listed by nickname (A to Z), so the order doesn't jump between calls.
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
