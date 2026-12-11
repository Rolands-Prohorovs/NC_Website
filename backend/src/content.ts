import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// The frontend's pure daily-set helpers (API.md "Daily sets"), imported rather than copied so
// the two can't drift apart.
import { TIERS, setNumbers, tasksOfSet, type DailyDef, type PoolTask, type Tier } from '../../src/lib/daily.ts';

// Task definitions are content, not database rows (API.md Q5): src/content/<city>/city.json
// holds the to-do tasks and the XP of each daily tier, daily.json the daily pool (sets of
// tasks, D22). The backend reads only ids, tiers, sets and XP; it never needs the texts. The
// frontend build checks these files fully (src/lib/schema.ts); here we check just what the
// backend relies on, and refuse to start if something is wrong instead of running with half
// the tasks.

export type City = {
  id: string;
  /** To-do task id -> XP, in content order. */
  todo: Map<string, number>;
  /** XP of a daily task of each tier. */
  dailyXp: Record<Tier, number>;
  /** The daily pool, id -> definition (with its set). */
  pool: Map<string, PoolTask>;
  /** The pool's set numbers, lowest first. */
  sets: number[];
};

/** A task of today's set, as API.md `Daily.offered` shows it. */
export type OfferedTask = DailyDef & { xp: number };

const DEFAULT_DIR = fileURLToPath(new URL('../../src/content/', import.meta.url));
const ID_RE = /^[a-z0-9-]+$/;

let cities = new Map<string, City>();

/** Loads every city once at startup. CONTENT_DIR overrides where the content folder is. */
export async function initContent(dir = process.env.CONTENT_DIR ?? DEFAULT_DIR): Promise<void> {
  cities = await loadCities(dir);
}

export function getCity(id: string): City | undefined {
  return cities.get(id);
}

/** Reads all cities from a content folder: one subfolder per city, named by its id. */
export async function loadCities(dir: string): Promise<Map<string, City>> {
  const entries = await readdir(dir, { withFileTypes: true });
  const result = new Map<string, City>();
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const city = await loadCity(path.join(dir, entry.name), entry.name);
    result.set(city.id, city);
  }
  if (result.size === 0) throw new Error(`${dir}: no city folders found`);
  return result;
}

async function loadCity(dir: string, id: string): Promise<City> {
  if (!ID_RE.test(id)) throw new Error(`${dir}: city folder name must be a-z 0-9 -`);
  const cityFile = path.join(dir, 'city.json');
  const dailyFile = path.join(dir, 'daily.json');
  const cityJson = await readJson(cityFile);
  const dailyJson = await readJson(dailyFile);

  // city.json: to-do tasks
  const todo = new Map<string, number>();
  const tasks = field(cityJson, 'tasks', cityFile);
  if (!Array.isArray(tasks)) throw new Error(`${cityFile}: "tasks" must be a list`);
  for (const task of tasks) {
    const taskId = field(task, 'id', cityFile);
    if (typeof taskId !== 'string' || !ID_RE.test(taskId)) {
      throw new Error(`${cityFile}: to-do task id ${JSON.stringify(taskId)} must be a-z 0-9 -`);
    }
    if (todo.has(taskId)) throw new Error(`${cityFile}: to-do task "${taskId}" appears twice`);
    todo.set(taskId, wholeNumber(field(task, 'xp', cityFile), `${cityFile}: xp of "${taskId}"`));
  }

  // city.json: XP of each daily tier
  const xp = field(field(cityJson, 'daily', cityFile), 'xp', cityFile);
  const dailyXp = {} as Record<Tier, number>;
  for (const tier of TIERS) {
    dailyXp[tier] = wholeNumber(field(xp, tier, cityFile), `${cityFile}: daily.xp.${tier}`);
  }

  // daily.json: the pool, in sets of up to one task per tier
  const pool = new Map<string, PoolTask>();
  const tierTaken = new Set<string>(); // "set:tier"
  const poolTasks = field(dailyJson, 'tasks', dailyFile);
  if (!Array.isArray(poolTasks)) throw new Error(`${dailyFile}: "tasks" must be a list`);
  for (const task of poolTasks) {
    const taskId = field(task, 'id', dailyFile);
    const tier = field(task, 'tier', dailyFile);
    if (typeof taskId !== 'string' || !ID_RE.test(taskId)) {
      throw new Error(`${dailyFile}: daily task id ${JSON.stringify(taskId)} must be a-z 0-9 -`);
    }
    if (!TIERS.includes(tier as Tier)) {
      throw new Error(`${dailyFile}: tier of "${taskId}" must be one of ${TIERS.join(', ')}`);
    }
    const set = field(task, 'set', dailyFile);
    if (!Number.isInteger(set) || (set as number) < 1) {
      throw new Error(`${dailyFile}: set of "${taskId}" must be a whole number >= 1`);
    }
    if (pool.has(taskId)) throw new Error(`${dailyFile}: daily task "${taskId}" appears twice`);
    if (tierTaken.has(`${set}:${tier}`)) {
      throw new Error(`${dailyFile}: set ${set} has two ${tier} tasks`);
    }
    tierTaken.add(`${set}:${tier}`);
    pool.set(taskId, { id: taskId, tier: tier as Tier, set: set as number });
  }

  return { id, todo, dailyXp, pool, sets: setNumbers([...pool.values()]) };
}

/** The tasks of one set with their XP, easy first. Empty if the set isn't in the pool. */
export function setTasks(city: City, set: number): OfferedTask[] {
  return tasksOfSet([...city.pool.values()], set).map((task) => ({
    id: task.id,
    tier: task.tier,
    xp: city.dailyXp[task.tier],
  }));
}

const helsinkiDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar day in Finland ("YYYY-MM-DD"): streaks and daily sets use Helsinki time. */
export function todayInHelsinki(now = new Date()): string {
  const parts = Object.fromEntries(helsinkiDate.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

async function readJson(file: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    throw new Error(`${file}: file is missing`);
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`${file}: not valid JSON (${(err as Error).message})`);
  }
}

/** obj[key], or an error naming the file if obj isn't an object or the key is missing. */
function field(obj: unknown, key: string, file: string): unknown {
  if (typeof obj !== 'object' || obj === null || !(key in obj)) {
    throw new Error(`${file}: "${key}" is missing`);
  }
  return (obj as Record<string, unknown>)[key];
}

/** XP values are whole numbers >= 0 (the database stores XP as an integer). */
function wholeNumber(value: unknown, where: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(`${where} must be a whole number >= 0, got ${JSON.stringify(value)}`);
  }
  return value as number;
}
