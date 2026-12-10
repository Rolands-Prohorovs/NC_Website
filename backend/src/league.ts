import type { FastifyInstance } from 'fastify';
import { pool } from './db.ts';
import { currentUser, fail } from './auth.ts';
import { getCity } from './content.ts';

// League (API.md "League", D15, D21): every user with an account, also with 0 XP, ranked by
// XP in a city (to-do XP + daily XP, the same total as Progress.xp). Equal XP shares a rank
// (1, 2, 2, 4). Public: readable without logging in.

const LIMIT_DEFAULT = 50;
const LIMIT_MAX = 100;

type Row = { id: string; nickname: string; xp: number; rank: number; pos: number };

export async function leagueRoutes(app: FastifyInstance) {
  app.get<{ Params: { city: string }; Querystring: { limit?: string } }>(
    '/api/cities/:city/league',
    async (request, reply) => {
      const city = getCity(request.params.city);
      if (!city) return fail(reply, 404, 'unknown_city', `No city "${request.params.city}"`);

      const raw = request.query.limit;
      const limit = raw === undefined ? LIMIT_DEFAULT : Number(raw);
      if (!Number.isInteger(limit) || limit < 1 || limit > LIMIT_MAX) {
        return fail(reply, 400, 'invalid_request', `limit must be a whole number 1 to ${LIMIT_MAX}`);
      }
      const me = await currentUser(request);

      // To-do XP comes from city.json, so the task ids and their XP go in as two arrays.
      // Ties are listed by nickname so the order doesn't jump between calls.
      const { rows } = await pool.query<Row>(
        `with todo_xp as (
           select * from unnest($2::text[], $3::int[]) as t(task_id, xp)
         ),
         totals as (
           select u.id, u.nickname,
                  (coalesce((select sum(t.xp) from todo_done td join todo_xp t on t.task_id = td.task_id
                              where td.user_id = u.id and td.city = $1 and td.done), 0)
                 + coalesce((select sum(d.xp) from daily_done d
                              where d.user_id = u.id and d.city = $1), 0))::int as xp
             from users u
         ),
         ranked as (
           select id, nickname, xp,
                  rank() over (order by xp desc)::int as rank,
                  row_number() over (order by xp desc, lower(nickname), id)::int as pos
             from totals
         )
         select id, nickname, xp, rank, pos from ranked
          where pos <= $4 or id = $5
          order by pos`,
        [city.id, [...city.todo.keys()], [...city.todo.values()], limit, me?.id ?? null]
      );

      const publicRow = (row: Row) => ({ nickname: row.nickname, xp: row.xp, rank: row.rank });
      const meRow = me ? rows.find((row) => row.id === me.id) : undefined;
      return {
        top: rows.filter((row) => row.pos <= limit).map(publicRow),
        me: meRow ? publicRow(meRow) : null,
      };
    }
  );
}
