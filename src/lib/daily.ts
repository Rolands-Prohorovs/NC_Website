// Daily tasks: which set of a city's pool a user is offered on a given day (DECISIONS.md D22).
//
// The pool is made of numbered sets of three tasks: one easy, one medium, one hard. A day offers
// one whole set. Every day the user's daily tasks load, they get the next set (in set number
// order, wrapping around) from which they haven't done any task yet; once they have done a task
// from every set there are no daily tasks left.
//
// Pure functions only: no React, no DOM, no storage. The backend owns this once it exists (D7)
// and keeps the shown sets and the ticks; until then the browser runs it. API.md "Daily sets"
// describes the same rule in words; keep the two in sync when changing anything here.

export const TIERS = ['easy', 'medium', 'hard'] as const;
export type Tier = (typeof TIERS)[number];

/** A daily task's id and tier. Its XP comes from its tier. */
export type DailyDef = { id: string; tier: Tier };
/** One task of the pool (src/content/<city>/daily.json): which set it belongs to as well. */
export type PoolTask = DailyDef & { set: number };

/** Whole days from 1970-01-01 to a calendar date "YYYY-MM-DD" (no time zone involved). */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** The pool's set numbers, lowest first. */
export function setNumbers(pool: readonly PoolTask[]): number[] {
  return [...new Set(pool.map((task) => task.set))].sort((a, b) => a - b);
}

/** The tasks of one set, easy first. */
export function tasksOfSet<T extends PoolTask>(pool: readonly T[], set: number): T[] {
  return pool
    .filter((task) => task.set === set)
    .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
}

/**
 * The set shown to a logged-in user on a day they haven't been shown one yet: the first set
 * after `lastShown` (wrapping around to the lowest) with no task in `doneSets`. `lastShown` is
 * the set they were shown on their most recent earlier day, or null on their first day.
 * Null when every set is done: the user has finished the pool.
 *
 * So the first round shows every set once; after it, only the sets with nothing done come back,
 * round after round, until none are left. A set number that is no longer in the pool still works
 * as `lastShown` (the next higher one follows).
 */
export function nextSet(
  pool: readonly PoolTask[],
  doneSets: ReadonlySet<number>,
  lastShown: number | null
): number | null {
  const open = setNumbers(pool).filter((set) => !doneSets.has(set));
  if (!open.length) return null;
  if (lastShown === null) return open[0];
  return open.find((set) => set > lastShown) ?? open[0];
}

/**
 * The set shown to logged-out visitors on `date` ("YYYY-MM-DD"): the same for everyone, one
 * after the other. They can't tick it (D17), so nothing about it is stored.
 */
export function setOfTheDay(pool: readonly PoolTask[], date: string): number | null {
  const sets = setNumbers(pool);
  return sets.length ? sets[dayNumber(date) % sets.length] : null;
}

/** Where the browser fetches a city's pool with the texts of one language (built statically). */
export const dailyPoolUrl = (cityId: string, lang: string) =>
  `/data/${encodeURIComponent(cityId)}/${encodeURIComponent(lang)}/daily.json`;

/** One entry of that file: definition + text in the page's language. */
export type DailyPoolEntry = PoolTask & { label: string; hint: string };
export type DailyPoolFile = { tasks: DailyPoolEntry[] };

// ---------- DEPRECATED: the old offer (D16), replaced by sets (D22) ----------
// The frontend no longer uses anything below. It is kept only because backend/src/content.ts
// and backend/src/daily.test.ts still import it (with city.json `daily.perDay`). Delete it once
// the backend shows sets instead.

/** How many tasks of each tier were offered per day (city.json `daily.perDay`). */
export type DailyQuota = Record<Tier, number>;

/** 32-bit FNV-1a over the string's char codes. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const random = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** DEPRECATED (D22). The same tasks for everyone on `date`: `perDay[tier]` of each tier. */
export function pickDaily<T extends DailyDef>(
  pool: readonly T[],
  perDay: DailyQuota,
  cityId: string,
  date: string
): T[] {
  const day = dayNumber(date);
  return TIERS.flatMap((tier) => {
    const tasks = pool
      .filter((task) => task.tier === tier)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const count = Math.min(Math.max(0, Math.floor(perDay[tier])), tasks.length);
    if (count === 0) return [];
    const daysPerRound = Math.floor(tasks.length / count);
    const round = Math.floor(day / daysPerRound);
    const slot = day % daysPerRound;
    return shuffled(tasks, hash32(`${cityId}:${tier}:${round}`)).slice(
      slot * count,
      slot * count + count
    );
  });
}
