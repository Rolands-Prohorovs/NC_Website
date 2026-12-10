import type { FastifyInstance } from 'fastify';
import { pool } from './db.ts';
import { fail } from './auth.ts';
import { setTasks, todayInHelsinki, type City } from './content.ts';
import { awardBadgeIfComplete, buildProgress, context, doneSets, type Params } from './progress.ts';
// The frontend's reference implementation of "which set comes next" (API.md "Daily sets").
import { nextSet } from '../../src/lib/daily.ts';

// Daily tasks (API.md "Daily tasks", D17, D22). A day offers one set of three tasks, chosen per
// user: the next set (in number order, wrapping around) with nothing done yet. All endpoints
// need an account (D17). The day is the Helsinki calendar day.

/** Today's set if one was already shown today, else null. Never chooses one. */
async function shownToday(userId: string, city: City, day: string): Promise<number | null> {
  const { rows } = await pool.query<{ set_number: number }>(
    'select set_number from daily_shown where user_id = $1 and city = $2 and day = $3',
    [userId, city.id, day]
  );
  return rows[0]?.set_number ?? null;
}

/**
 * Today's set. The first call of a day chooses it with nextSet and stores it, so every later
 * call that day (and every tick) sees the same set. Null once every set is done; then nothing
 * is stored, so sets added to the content later are picked up.
 */
async function setForToday(userId: string, city: City, day: string): Promise<number | null> {
  const stored = await shownToday(userId, city, day);
  if (stored !== null) return stored;

  const last = await pool.query<{ set_number: number }>(
    `select set_number from daily_shown
      where user_id = $1 and city = $2 and day < $3
      order by day desc limit 1`,
    [userId, city.id, day]
  );
  const set = nextSet(
    [...city.pool.values()],
    await doneSets(userId, city),
    last.rows[0]?.set_number ?? null
  );
  if (set === null) return null;

  const inserted = await pool.query(
    `insert into daily_shown (user_id, city, day, set_number) values ($1, $2, $3, $4)
     on conflict (user_id, city, day) do nothing`,
    [userId, city.id, day, set]
  );
  // 0 rows: another request of the same user stored today's set a moment earlier; use that one.
  return inserted.rowCount ? set : shownToday(userId, city, day);
}

export async function dailyRoutes(app: FastifyInstance) {
  app.get<{ Params: Params }>('/api/cities/:city/daily', async (request, reply) => {
    const ctx = await context(request, reply);
    if (!ctx) return reply;
    const { userId, city } = ctx;
    const day = todayInHelsinki();

    const set = await setForToday(userId, city, day);
    const offered = set === null ? [] : setTasks(city, set);
    const doneToday = await pool.query<{ task_id: string }>(
      'select task_id from daily_done where user_id = $1 and city = $2 and day = $3',
      [userId, city.id, day]
    );
    const doneIds = new Set(doneToday.rows.map((row) => row.task_id));
    const sets = await doneSets(userId, city);

    return {
      day,
      set,
      offered,
      done: offered.filter((task) => doneIds.has(task.id)).map((task) => task.id),
      sets: { done: city.sets.filter((s) => sets.has(s)).length, total: city.sets.length },
    };
  });

  // Complete a task of today's set. XP is stored with it (the tier's XP now), so changing a
  // tier's XP later doesn't change anyone's past XP. Repeating it changes nothing.
  app.put<{ Params: Params }>('/api/cities/:city/daily/:taskId', async (request, reply) => {
    const ctx = await context(request, reply);
    if (!ctx) return reply;
    const { userId, city } = ctx;
    const task = city.pool.get(request.params.taskId!);
    if (!task) return fail(reply, 404, 'unknown_task', `No task "${request.params.taskId}"`);

    const day = todayInHelsinki();
    if ((await shownToday(userId, city, day)) !== task.set) {
      return fail(reply, 409, 'not_offered_today', `"${task.id}" is not in today's set`);
    }
    await pool.query(
      `insert into daily_done (user_id, city, day, task_id, xp) values ($1, $2, $3, $4, $5)
       on conflict (user_id, city, day, task_id) do nothing`,
      [userId, city.id, day, task.id, city.dailyXp[task.tier]]
    );
    await awardBadgeIfComplete(userId, city);
    return buildProgress(userId, city);
  });

  // Un-tick, same day only (yesterday's set is no longer today's: 409). Removes the XP and, if
  // it was the day's only activity, the streak day. A badge already earned stays.
  app.delete<{ Params: Params }>('/api/cities/:city/daily/:taskId', async (request, reply) => {
    const ctx = await context(request, reply);
    if (!ctx) return reply;
    const { userId, city } = ctx;
    const task = city.pool.get(request.params.taskId!);
    if (!task) return fail(reply, 404, 'unknown_task', `No task "${request.params.taskId}"`);

    const day = todayInHelsinki();
    if ((await shownToday(userId, city, day)) !== task.set) {
      return fail(reply, 409, 'not_offered_today', `"${task.id}" is not in today's set`);
    }
    await pool.query(
      'delete from daily_done where user_id = $1 and city = $2 and day = $3 and task_id = $4',
      [userId, city.id, day, task.id]
    );
    return buildProgress(userId, city);
  });
}
