// The daily-set rule (API.md "Daily sets", D22) as the backend uses it: nextSet from the
// frontend's src/lib/daily.ts, fed the way backend/src/daily.ts feeds it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSet, type PoolTask } from '../../src/lib/daily.ts';

const poolOf = (sets: number[]): PoolTask[] =>
  sets.flatMap((set) => [
    { id: `e${set}`, tier: 'easy' as const, set },
    { id: `m${set}`, tier: 'medium' as const, set },
  ]);

/** Days in a row: which set is shown, and whether the user does a task from it that day. */
function simulate(pool: PoolTask[], doesTask: (set: number, day: number) => boolean, days = 30) {
  const done = new Set<number>();
  let last: number | null = null;
  const shown: (number | null)[] = [];
  for (let day = 0; day < days; day++) {
    const set = nextSet(pool, done, last);
    shown.push(set);
    if (set === null) break;
    last = set;
    if (doesTask(set, day)) done.add(set);
  }
  return shown;
}

test('API.md example: tasks done on sets 2 and 4, then every day after the first round', () => {
  const shown = simulate(poolOf([1, 2, 3, 4, 5]), (set, day) => set === 2 || set === 4 || day >= 5);
  assert.deepEqual(shown, [1, 2, 3, 4, 5, 1, 3, 5, null]);
});

test('a user who never does a task goes round and round', () => {
  const shown = simulate(poolOf([1, 2, 3]), () => false, 7);
  assert.deepEqual(shown, [1, 2, 3, 1, 2, 3, 1]);
});

test('a user who does a task every day finishes after one round', () => {
  assert.deepEqual(simulate(poolOf([1, 2, 3]), () => true), [1, 2, 3, null]);
});

test('a set removed from the content still works as the last one shown', () => {
  assert.equal(nextSet(poolOf([1, 3, 4]), new Set(), 2), 3);
});

test('sets added later are offered to a user who had finished', () => {
  const done = new Set([1, 2]);
  assert.equal(nextSet(poolOf([1, 2]), done, 2), null);
  assert.equal(nextSet(poolOf([1, 2, 3]), done, 2), 3);
});
