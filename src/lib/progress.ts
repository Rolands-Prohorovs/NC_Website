import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  dailyPoolUrl,
  pickDaily,
  type DailyPoolEntry,
  type DailyPoolFile,
  type Tier,
} from './daily';
import { USE_MOCK_API, useAuth, type AuthState } from './auth';
import type { City, Task } from './schema';

// Checklist progress (stored on this device for now) and daily-task ticks (need an account:
// this device while the API is mocked, the server otherwise).
// TODO: move the to-do list to the API too once the backend (PostgreSQL) exists.
//
// State lives in this module rather than in a component, so every island on the
// page (header pills, home dashboard, progress page) sees the same ticks.

const EMPTY: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
}

function toggled(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

// ---------- To-do list: progress:<cityId> = ["taskId", ...] ----------

const cache = new Map<string, ReadonlySet<string>>();
const keyFor = (cityId: string) => `progress:${cityId}`;

function read(cityId: string): ReadonlySet<string> {
  let done = cache.get(cityId);
  if (!done) {
    done = EMPTY;
    try {
      const raw = localStorage.getItem(keyFor(cityId));
      if (raw) done = new Set(JSON.parse(raw) as string[]);
    } catch {
      /* storage unavailable */
    }
    cache.set(cityId, done);
  }
  return done;
}

export type Progress = {
  done: ReadonlySet<string>;
  toggle: (id: string) => void;
  xp: number;
  doneCount: number;
  total: number;
};

/**
 * `xp` = baseXp + XP of the ticked to-do tasks + all XP earned from daily tasks. Logged out,
 * daily tasks add nothing: ticking them needs an account (DECISIONS.md D17).
 */
export function useProgress(cityId: string, tasks: Task[], baseXp: number): Progress {
  // Server render and hydration use EMPTY; the saved ticks appear right after.
  const done = useSyncExternalStore(subscribe, () => read(cityId), () => EMPTY);
  const source = dailySource(useAuth());
  const dailyXp = useSyncExternalStore(subscribe, () => dailyXpOf(source, cityId), () => 0);

  // Daily XP of a logged-in user comes from the server, also on pages without daily tasks.
  useEffect(() => {
    if (source.kind === 'server' && !serverDaily.has(serverKey(source, cityId)))
      void loadServerDaily(source, cityId, tasks);
  }, [source, cityId, tasks]);

  const toggle = useCallback(
    (id: string) => {
      const next = toggled(read(cityId), id);
      cache.set(cityId, next);
      save(keyFor(cityId), [...next]);
    },
    [cityId]
  );

  return useMemo(() => {
    const known = tasks.filter((task) => done.has(task.id));
    return {
      done,
      toggle,
      xp: baseXp + dailyXp + known.reduce((sum, task) => sum + task.xp, 0),
      doneCount: known.length,
      total: tasks.length,
    };
  }, [done, dailyXp, toggle, tasks, baseXp]);
}

// ---------- Daily tasks (DECISIONS.md D16, D17) ----------
// Ticking a daily task needs an account (D17). Logged out, today's tasks are shown (picked in
// the browser with the device's date) but can't be ticked and give no XP. Logged in:
// - USE_MOCK_API true: this device stands in for the server (localStorage, below);
// - USE_MOCK_API false: the API's /daily endpoints, with the server's day and offer (API.md).

/** Where today's ticks and the daily XP come from. */
type DailySource =
  | { kind: 'unknown' } // the login state isn't known yet (server render, hydration)
  | { kind: 'guest' }
  | { kind: 'device' }
  | { kind: 'server'; nickname: string };

const UNKNOWN_SOURCE: DailySource = { kind: 'unknown' };
const GUEST_SOURCE: DailySource = { kind: 'guest' };
const DEVICE_SOURCE: DailySource = { kind: 'device' };
const serverSources = new Map<string, DailySource>();

/** The same object for the same state, so it can be an effect dependency. */
function dailySource(auth: AuthState): DailySource {
  if (auth.status !== 'ready') return UNKNOWN_SOURCE;
  if (!auth.user) return GUEST_SOURCE;
  if (USE_MOCK_API) return DEVICE_SOURCE;
  const { nickname } = auth.user;
  let source = serverSources.get(nickname);
  if (!source) {
    source = { kind: 'server', nickname };
    serverSources.set(nickname, source);
  }
  return source;
}

function dailyXpOf(source: DailySource, cityId: string): number {
  if (source.kind === 'device') return readDaily(cityId).xp;
  if (source.kind === 'server') {
    const state = serverDaily.get(serverKey(source, cityId));
    return state && state !== 'error' ? state.xp : 0;
  }
  return 0;
}

// ---------- Mock: daily:<cityId> = { date: "YYYY-MM-DD", done: ["taskId", ...], xp: 35 } ----------
// Only read and written while USE_MOCK_API is true and someone is logged in.
// Ticks count only for `date`; on any other (local) day every daily task shows as unchecked.
// Ids in `done` that are not offered today (data saved before the pool existed, or a task that
// was removed from the pool) are ignored; the XP stays.
// `xp` is all XP ever earned from daily tasks (today's included): ticking adds the task's XP,
// un-ticking the same day removes it, and it is kept when the ticks reset.

type DailyState = { date: string; done: ReadonlySet<string>; xp: number };

const dailyCache = new Map<string, DailyState>();
const dailyKeyFor = (cityId: string) => `daily:${cityId}`;

/** Today's date in the device's local time zone, as YYYY-MM-DD. */
function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today in Helsinki, as YYYY-MM-DD: the day the server's offer is for (API.md). */
function helsinkiToday(): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Helsinki' }).format(new Date());
}

function readDaily(cityId: string): DailyState {
  let state = dailyCache.get(cityId);
  if (!state) {
    state = { date: '', done: EMPTY, xp: 0 };
    try {
      const raw = localStorage.getItem(dailyKeyFor(cityId));
      const saved = raw
        ? (JSON.parse(raw) as { date?: unknown; done?: unknown; xp?: unknown })
        : null;
      if (saved && typeof saved.date === 'string' && Array.isArray(saved.done))
        state = {
          date: saved.date,
          done: new Set(saved.done as string[]),
          // Missing in data saved before daily tasks gave XP.
          xp: typeof saved.xp === 'number' && saved.xp > 0 ? saved.xp : 0,
        };
    } catch {
      /* storage unavailable or corrupt: start empty */
    }
    dailyCache.set(cityId, state);
  }
  return state;
}

/** Today's ticks; a stored day that isn't today counts as nothing done. */
function dailySnapshot(cityId: string): ReadonlySet<string> {
  const state = readDaily(cityId);
  return state.date === today() ? state.done : EMPTY;
}

/** Like `subscribe`, but also re-checks the date at local midnight and when the tab becomes visible. */
function subscribeDaily(listener: () => void) {
  const unsubscribe = subscribe(listener);
  let timer: ReturnType<typeof setTimeout>;
  const scheduleMidnight = () => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    // +1 s so the timer never fires just before midnight.
    timer = setTimeout(() => {
      listener();
      scheduleMidnight();
    }, midnight.getTime() - now.getTime() + 1000);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') listener();
  };
  scheduleMidnight();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    unsubscribe();
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

// ---------- Real API: GET/PUT/DELETE /api/cities/:city/daily (API.md "Daily tasks") ----------

/** API.md `Daily`. */
type ApiDaily = { day: string; offered: { id: string; tier: Tier; xp: number }[]; done: string[] };
/** The part of API.md `Progress` used here. */
type ApiProgress = { xp: number; todo: { done: string[] } };

type ServerDaily = {
  day: string;
  offered: ApiDaily['offered'];
  done: ReadonlySet<string>;
  /** All XP the user earned from daily tasks in this city. */
  xp: number;
};

// Keyed by user and city, so logging in as someone else never shows the previous user's ticks.
const serverDaily = new Map<string, ServerDaily | 'error'>();
const serverLoading = new Map<string, Promise<void>>();
const serverKey = (source: DailySource & { kind: 'server' }, cityId: string) =>
  `${source.nickname.toLowerCase()}|${cityId}`;

const notify = () => listeners.forEach((l) => l());

const cityPath = (cityId: string) => `/api/cities/${encodeURIComponent(cityId)}`;

async function apiJson<T>(method: string, path: string): Promise<T> {
  const res = await fetch(path, { method, credentials: 'same-origin' });
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * `Progress.xp` is to-do XP + daily XP; the daily part is what is left after the to-do tasks
 * the server counts as done. (The page still shows the to-do ticks of this device until the
 * to-do list moves to the API too.)
 */
function dailyXpFrom(progress: ApiProgress, tasks: Task[]): number {
  const done = new Set(progress.todo.done);
  const todoXp = tasks.reduce((sum, task) => sum + (done.has(task.id) ? task.xp : 0), 0);
  return Math.max(0, progress.xp - todoXp);
}

/** Loads today's offer, ticks and daily XP. Concurrent calls share one request. */
function loadServerDaily(
  source: DailySource & { kind: 'server' },
  cityId: string,
  tasks: Task[]
): Promise<void> {
  const key = serverKey(source, cityId);
  let loading = serverLoading.get(key);
  if (!loading) {
    loading = Promise.all([
      apiJson<ApiDaily>('GET', `${cityPath(cityId)}/daily`),
      apiJson<ApiProgress>('GET', `${cityPath(cityId)}/progress`),
    ])
      .then(
        ([daily, progress]) => {
          serverDaily.set(key, {
            day: daily.day,
            offered: daily.offered,
            done: new Set(daily.done),
            xp: dailyXpFrom(progress, tasks),
          });
        },
        (err) => {
          console.warn('Daily tasks failed to load', err);
          serverDaily.set(key, 'error');
        }
      )
      .finally(() => {
        serverLoading.delete(key);
        notify();
      });
    serverLoading.set(key, loading);
  }
  return loading;
}

/** Ticks or un-ticks at once, then takes the XP from the server's answer. */
async function toggleOnServer(
  source: DailySource & { kind: 'server' },
  cityId: string,
  tasks: Task[],
  task: OfferedTask
) {
  const key = serverKey(source, cityId);
  const state = serverDaily.get(key);
  if (!state || state === 'error') return;
  const wasDone = state.done.has(task.id);
  serverDaily.set(key, {
    ...state,
    done: toggled(state.done, task.id),
    xp: Math.max(0, state.xp + (wasDone ? -task.xp : task.xp)),
  });
  notify();
  try {
    const progress = await apiJson<ApiProgress>(
      wasDone ? 'DELETE' : 'PUT',
      `${cityPath(cityId)}/daily/${encodeURIComponent(task.id)}`
    );
    const now = serverDaily.get(key);
    if (now && now !== 'error') serverDaily.set(key, { ...now, xp: dailyXpFrom(progress, tasks) });
    notify();
  } catch (err) {
    // Offline, logged out elsewhere, or 409 not_offered_today after midnight: show the
    // server's state again instead of the tick that didn't happen.
    console.warn('Daily task could not be saved', err);
    await loadServerDaily(source, cityId, tasks);
  }
}

// ---------- The pool (texts) ----------

// The pool is fetched once per city + language and shared by every island on the page. Every
// source needs it: the server's offer is ids only, the texts are static files (API.md).
const poolCache = new Map<string, Promise<DailyPoolEntry[]>>();

function fetchPool(cityId: string, lang: string): Promise<DailyPoolEntry[]> {
  const url = dailyPoolUrl(cityId, lang);
  let pool = poolCache.get(url);
  if (!pool) {
    pool = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return ((await res.json()) as DailyPoolFile).tasks;
    });
    // A failed download is not remembered, so the next page view tries again.
    pool.catch(() => poolCache.delete(url));
    poolCache.set(url, pool);
  }
  return pool;
}

/** A task offered today: its text in the page's language and the XP of its tier. */
export type OfferedTask = { id: string; tier: Tier; xp: number; label: string; hint: string };

export type Daily = {
  /** `loading` during server render, hydration, the login check and the downloads. */
  status: 'loading' | 'ready' | 'error';
  /** Today's tasks, easy first. Empty until `ready`. */
  tasks: OfferedTask[];
  /** How many tasks a day offers according to city.json; known before the pool has loaded. */
  quota: number;
  /** Logged out: the tasks are shown, but ticking them needs an account (D17). */
  locked: boolean;
  done: ReadonlySet<string>;
  toggle: (id: string) => void;
  doneCount: number;
  total: number;
};

/**
 * Today's daily tasks for a city and their ticks (DECISIONS.md D16, D17).
 *
 * The site is built statically, so "today" is only known in the browser: the first render (and
 * the server's) has no tasks. Logged out or mocked, the pool for this language is downloaded
 * and `pickDaily` chooses today's with the device's date; with the real API the server says
 * which tasks are offered and which are done. Module-level stores, so Home, Progress and the
 * header stay in sync.
 */
export function useDaily(city: City, lang: string): Daily {
  const cityId = city.id;
  const source = dailySource(useAuth());
  // null on the server and while hydrating, so the HTML never depends on the date.
  const date = useSyncExternalStore(
    subscribeDaily,
    source.kind === 'server' ? helsinkiToday : today,
    () => null
  );
  const deviceTicks = useSyncExternalStore(subscribeDaily, () => dailySnapshot(cityId), () => EMPTY);
  const server = useSyncExternalStore(
    subscribe,
    () => (source.kind === 'server' ? serverDaily.get(serverKey(source, cityId)) : undefined),
    () => undefined
  );
  const [pool, setPool] = useState<DailyPoolEntry[] | 'error' | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPool(cityId, lang)
      .then((tasks) => !cancelled && setPool(tasks))
      .catch((err) => {
        console.warn('Daily tasks failed to load', err);
        if (!cancelled) setPool('error');
      });
    return () => {
      cancelled = true;
    };
  }, [cityId, lang]);

  // Load the server's state, and again once its day is over (checked at local midnight and
  // when the tab becomes visible).
  useEffect(() => {
    if (source.kind !== 'server' || !date) return;
    const state = serverDaily.get(serverKey(source, cityId));
    if (!state || (state !== 'error' && state.day < date)) void loadServerDaily(source, cityId, city.tasks);
  }, [source, date, cityId, city.tasks]);

  const { xp: tierXp, perDay } = city.daily;
  const tasks = useMemo<OfferedTask[] | null>(() => {
    if (source.kind === 'unknown' || !date || !pool || pool === 'error') return null;
    let offered: { id: string; tier: Tier; xp: number }[];
    if (source.kind === 'server') {
      if (!server || server === 'error') return null;
      offered = server.offered;
    } else {
      offered = pickDaily(pool, perDay, cityId, date).map(({ id, tier }) => ({
        id,
        tier,
        xp: tierXp[tier],
      }));
    }
    const byId = new Map(pool.map((task) => [task.id, task]));
    // A task the server offers but this build has no text for (content deployed separately) is
    // left out rather than shown without a label.
    return offered.flatMap((task) => {
      const text = byId.get(task.id);
      return text ? [{ ...task, label: text.label, hint: text.hint }] : [];
    });
  }, [source, date, pool, server, cityId, tierXp, perDay]);

  const done =
    source.kind === 'device'
      ? deviceTicks
      : source.kind === 'server' && server && server !== 'error'
        ? server.done
        : EMPTY;

  const toggle = useCallback(
    (id: string) => {
      const task = tasks?.find((t) => t.id === id);
      if (!task) return;
      if (source.kind === 'server') {
        void toggleOnServer(source, cityId, city.tasks, task);
        return;
      }
      if (source.kind !== 'device') return; // logged out: ticking needs an account (D17)
      const day = today();
      // Only today's offered tasks are kept; anything else in storage is stale.
      const before = new Set(tasks!.filter((t) => dailySnapshot(cityId).has(t.id)).map((t) => t.id));
      const next = toggled(before, id);
      const xp = Math.max(0, readDaily(cityId).xp + (before.has(id) ? -task.xp : task.xp));
      dailyCache.set(cityId, { date: day, done: next, xp });
      save(dailyKeyFor(cityId), { date: day, done: [...next], xp });
    },
    [source, cityId, city.tasks, tasks]
  );

  return useMemo(() => {
    const failed = pool === 'error' || (source.kind === 'server' && server === 'error');
    const status = failed ? 'error' : tasks ? 'ready' : 'loading';
    const list = tasks ?? [];
    return {
      status,
      tasks: list,
      quota: perDay.easy + perDay.medium + perDay.hard,
      locked: source.kind === 'guest',
      done,
      toggle,
      doneCount: list.filter((task) => done.has(task.id)).length,
      total: list.length,
    };
  }, [pool, source, server, tasks, perDay, done, toggle]);
}
