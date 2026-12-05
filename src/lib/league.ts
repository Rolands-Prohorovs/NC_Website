import { useEffect, useMemo, useState } from 'react';
import { USE_MOCK_API } from './auth';

// League: every user of a city ranked by XP (DECISIONS.md D15; API.md "League").
// XP comes from to-do tasks and daily tasks. The table shows the top LEAGUE_LIMIT places, and the
// logged-in user's own row after them if they are further down (D21).
//
// Same switch as auth.ts: while Timofei's backend has no league endpoint, a MOCK answers.

/** How many places the table shows (D21). Rows below it are not sent. */
export const LEAGUE_LIMIT = 50;

/** One row of GET /api/cities/:city/league. */
export type LeagueRow = { nickname: string; xp: number; rank: number };
/** GET /api/cities/:city/league: the top places, and the logged-in user's row (null logged out). */
export type LeagueResponse = { top: LeagueRow[]; me: LeagueRow | null };
/** `gap`: places were skipped before this row (the user's own row below the top places). */
export type LeagueEntry = LeagueRow & { me: boolean; gap?: boolean };

type Player = { nickname: string; xp: number };

// ---------- MOCK ----------
// !! TEMPORARY. These players are INVENTED so the table can be designed and demoed before the
// !! backend exists. Never ship them to real users: delete this block with the auth mock.
const MOCK_PLAYERS: { nickname: string; xp: number }[] = [
  { nickname: 'moomin42', xp: 145 },
  { nickname: 'Aino_K', xp: 120 },
  { nickname: 'salpausselka', xp: 95 },
  { nickname: 'new-in-lahti', xp: 60 },
  { nickname: 'sauna_fan', xp: 35 },
  { nickname: 'Vesijarvi', xp: 10 },
];
// ---------- END MOCK ----------

async function fetchLeague(cityId: string): Promise<LeagueResponse> {
  const res = await fetch(
    `/api/cities/${encodeURIComponent(cityId)}/league?limit=${LEAGUE_LIMIT}`,
    { credentials: 'same-origin' }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as LeagueResponse;
}

/** Highest XP first; equal XP shares a rank (1, 2, 2, 4). Mock only: the server ranks. */
export function rankLeague(players: Player[], me: Player | null): LeagueEntry[] {
  const mine = me?.nickname.toLowerCase();
  const rows = players
    .filter((p) => p.nickname.toLowerCase() !== mine)
    .map((p) => ({ ...p, me: false }));
  if (me) rows.push({ ...me, me: true });
  // On equal XP the current user is listed first, then alphabetically.
  rows.sort(
    (a, b) => b.xp - a.xp || Number(b.me) - Number(a.me) || a.nickname.localeCompare(b.nickname)
  );
  let rank = 0;
  return rows.map((row, i) => {
    if (i === 0 || row.xp !== rows[i - 1].xp) rank = i + 1;
    return { ...row, rank };
  });
}

/** The first `limit` places, then the user's own row (marked `gap`) if it is not among them. */
export function limitLeague(
  top: LeagueRow[],
  me: LeagueRow | null,
  limit = LEAGUE_LIMIT
): LeagueEntry[] {
  const mine = me?.nickname.toLowerCase();
  const rows: LeagueEntry[] = top
    .slice(0, limit)
    .map((row) => ({ ...row, me: row.nickname.toLowerCase() === mine }));
  if (me && !rows.some((row) => row.me)) rows.push({ ...me, me: true, gap: true });
  return rows;
}

/**
 * The league table for a city. `me` is the logged-in user with the XP shown on this device.
 * Mock: their row is ranked locally, so it moves as soon as they tick a task. Real API: the
 * server ranks everyone, and the table is fetched again whenever the user's XP changes.
 */
export function useLeague(cityId: string, me: Player | null): LeagueEntry[] | null {
  const [server, setServer] = useState<LeagueResponse | null>(null);
  const nickname = me?.nickname;
  const xp = me?.xp;
  const refetchOn = USE_MOCK_API ? undefined : `${nickname}:${xp}`;

  useEffect(() => {
    if (USE_MOCK_API) return;
    let cancelled = false;
    fetchLeague(cityId)
      .then((res) => !cancelled && setServer(res))
      .catch((err) => {
        console.warn('League failed to load', err);
        if (!cancelled) setServer({ top: [], me: null });
      });
    return () => {
      cancelled = true;
    };
  }, [cityId, refetchOn]);

  return useMemo(() => {
    if (USE_MOCK_API) {
      const player = nickname === undefined || xp === undefined ? null : { nickname, xp };
      const ranked = rankLeague(MOCK_PLAYERS, player);
      return limitLeague(ranked, ranked.find((row) => row.me) ?? null);
    }
    return server && limitLeague(server.top, server.me);
  }, [server, nickname, xp]);
}
