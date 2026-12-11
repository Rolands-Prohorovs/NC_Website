import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCities, setTasks, todayInHelsinki } from './content.ts';

const CONTENT_DIR = fileURLToPath(new URL('../../src/content/', import.meta.url));

test('reads the real Lahti content', async () => {
  const lahti = (await loadCities(CONTENT_DIR)).get('lahti');
  assert.ok(lahti, 'lahti is loaded');
  assert.equal(lahti.todo.size, 8);
  assert.equal(lahti.todo.get('dvv'), 25);
  assert.deepEqual(lahti.dailyXp, { easy: 5, medium: 10, hard: 15 });
  assert.ok(lahti.sets.length > 0, 'the daily pool has sets');
  assert.equal(lahti.sets[0], 1);

  // Set 1 is complete: one task per tier, easy first.
  assert.deepEqual(
    setTasks(lahti, 1).map((task) => [task.tier, task.xp]),
    [['easy', 5], ['medium', 10], ['hard', 15]]
  );
  assert.deepEqual(setTasks(lahti, 99999), []);
});

test('the day is counted in Helsinki time', () => {
  // November: UTC+2. 22:30 UTC is already 00:30 the next day in Finland.
  assert.equal(todayInHelsinki(new Date('2026-11-18T21:59:00Z')), '2026-11-18');
  assert.equal(todayInHelsinki(new Date('2026-11-18T22:30:00Z')), '2026-11-19');
  // Summer: UTC+3.
  assert.equal(todayInHelsinki(new Date('2026-06-30T20:59:00Z')), '2026-06-30');
  assert.equal(todayInHelsinki(new Date('2026-06-30T21:30:00Z')), '2026-07-01');
});

// A content folder with one city whose files we can break on purpose.
async function cityWith(city: unknown, daily: unknown): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'nc-content-'));
  await mkdir(path.join(dir, 'testcity'));
  if (city !== undefined) {
    await writeFile(path.join(dir, 'testcity', 'city.json'), JSON.stringify(city));
  }
  await writeFile(path.join(dir, 'testcity', 'daily.json'), JSON.stringify(daily));
  return dir;
}

const goodCity = {
  tasks: [{ id: 'sim', xp: 10 }],
  daily: { xp: { easy: 5, medium: 10, hard: 15 } },
};
const goodDaily = {
  tasks: [
    { id: 'walk', tier: 'easy', set: 2 },
    { id: 'cook', tier: 'medium', set: 2 },
    { id: 'say-hi', tier: 'easy', set: 1 },
  ],
};

const broken: [string, unknown, unknown, RegExp][] = [
  ['missing city.json', undefined, goodDaily, /city\.json: file is missing/],
  ['to-do task without xp', { ...goodCity, tasks: [{ id: 'sim' }] }, goodDaily, /"xp" is missing/],
  ['negative xp', { ...goodCity, tasks: [{ id: 'sim', xp: -5 }] }, goodDaily, /whole number/],
  ['same to-do id twice', { ...goodCity, tasks: [{ id: 'sim', xp: 1 }, { id: 'sim', xp: 2 }] }, goodDaily, /appears twice/],
  ['unknown tier', goodCity, { tasks: [{ id: 'walk', tier: 'extreme', set: 1 }] }, /tier of "walk"/],
  ['bad daily id', goodCity, { tasks: [{ id: 'Walk Now', tier: 'easy', set: 1 }] }, /must be a-z 0-9 -/],
  ['daily task without set', goodCity, { tasks: [{ id: 'walk', tier: 'easy' }] }, /"set" is missing/],
  ['set 0', goodCity, { tasks: [{ id: 'walk', tier: 'easy', set: 0 }] }, /whole number >= 1/],
  ['two easy tasks in one set', goodCity, { tasks: [{ id: 'a', tier: 'easy', set: 1 }, { id: 'b', tier: 'easy', set: 1 }] }, /set 1 has two easy tasks/],
];

for (const [name, city, daily, error] of broken) {
  test(`refuses to start on broken content: ${name}`, async () => {
    const dir = await cityWith(city, daily);
    try {
      await assert.rejects(loadCities(dir), error);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}

test('good test content loads; perDay is no longer needed', async () => {
  const dir = await cityWith(goodCity, goodDaily);
  try {
    const city = (await loadCities(dir)).get('testcity')!;
    assert.equal(city.todo.get('sim'), 10);
    assert.deepEqual(city.sets, [1, 2]);
    assert.deepEqual(setTasks(city, 2).map((t) => t.id), ['walk', 'cook']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
