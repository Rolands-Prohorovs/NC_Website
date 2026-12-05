// Levels: every XP_PER_LEVEL points is one level.
// DEPRECATED (DECISIONS.md D19, 2026-12-05): there are no levels any more and the frontend no
// longer uses this file. Kept only because backend/src/progress.ts still imports it for the old
// `level` field; delete it once the backend drops that field.

export const XP_PER_LEVEL = 100;

export type Level = {
  /** 1 at 0 XP. */
  level: number;
  /** XP still missing for the next level. */
  toNext: number;
  /** How far into the current level, 0 to 100 (for the meter). */
  pct: number;
};

export function levelOf(xp: number): Level {
  const into = xp % XP_PER_LEVEL;
  return {
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    toNext: XP_PER_LEVEL - into,
    pct: (into / XP_PER_LEVEL) * 100,
  };
}
