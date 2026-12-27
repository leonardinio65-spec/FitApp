import { describe, expect, it } from 'vitest';
import { paceTicks } from '../charts/scale';
import { averageOn, bigJump, parseBodyWeight } from './bodyWeight';
import { buildCatalog } from './catalog';
import { bigStep, levelOf, mondayOf, runsOf, summariseWeek } from './summary';
import { Workout } from './workout';

describe('body weight', () => {
  const weights = [{ day: '2026-12-19', kg: 90 }, { day: '2026-12-20', kg: 70 }, { day: '2026-12-24', kg: 68 }, { day: '2026-12-26', kg: 69 }];

  it('averages the days logged in the last 7 days', () => {
    // 20 to 26 December: (70 + 68 + 69) ÷ 3
    expect(averageOn(weights, '2026-12-26')).toBe(69);
    expect(averageOn(weights, '2027-01-05')).toBeNull();
  });

  it('asks only about a change of more than 5 kg within a week', () => {
    expect(bigJump(weights, '2026-12-27', 74)).toBeNull();
    expect(bigJump(weights, '2026-12-27', 74.1)).toEqual({ day: '2026-12-26', kg: 69 });
    expect(bigJump(weights, '2026-12-26', 78)).toEqual({ day: '2026-12-24', kg: 68 });
    expect(bigJump(weights, '2027-01-03', 80)).toBeNull();
  });

  it('reads a comma or a point and refuses impossible weights', () => {
    expect(['68,5', '68.46', '20', '400'].map(text => parseBodyWeight(text, 'kg'))).toEqual([68.5, 68.5, 20, 400]);
    expect(['', '682', '19.9', 'abc'].map(text => parseBodyWeight(text, 'kg'))).toEqual([null, null, null, null]);
  });
});

it('sums a week from Monday to Sunday', () => {
  expect(['2026-12-21', '2026-12-27', '2026-12-28'].map(mondayOf)).toEqual(['2026-12-21', '2026-12-21', '2026-12-28']);
  const day = (date: string, sets: Omit<Workout['sets'][number], 'id'>[]): Workout =>
    ({ id: date, name: 'W', date, createdAt: 0, sets: sets.map((s, i) => ({ ...s, id: `${date}${i}` })) });
  const bench = { exerciseId: 'bench-press', weight: 60, reps: 8 };
  const workouts = [
    day('2026-12-20', [bench]),
    day('2026-12-21', [{ ...bench, setType: 'Warm-up' }, bench, { ...bench, setType: 'Failure' }, { exerciseId: 'running', distanceKm: 2, minutes: 12 }]),
    day('2026-12-27', [{ exerciseId: 'running', distanceKm: 5.5, minutes: 30 }]),
  ];
  expect(summariseWeek(workouts, buildCatalog(), '2026-12-21')).toEqual({
    days: 2, workSets: 2, km: 7.5, muscles: { Chest: 2, 'Front delts': 1, Triceps: 1 },
  });
});

it('gives each muscle a level compared with its target', () => {
  expect([[0, 10], [4.5, 10], [5, 10], [9.5, 10], [10, 10], [15, 10], [15.5, 10], [3, 0], [3, undefined], [0, 0]].map(([sets, target]) => levelOf(sets!, target)))
    .toEqual(['none', 'low', 'half', 'half', 'reached', 'reached', 'far-above', 'no-target', 'no-target', 'none']);
});

describe('running', () => {
  const run = (date: string, ...sets: Partial<Workout['sets'][number]>[]): Workout =>
    ({ id: date, name: 'Run', date, createdAt: 0, sets: sets.map((s, i) => ({ id: `${date}${i}`, exerciseId: 'running', ...s })) });
  const workouts = [
    run('2026-12-20', { distanceKm: 11.1, minutes: 70, runType: 'Long' }),
    run('2026-12-10', { distanceKm: 10, minutes: 64, runType: 'Long' }),
    run('2026-12-01', { distanceKm: 1, minutes: 7, runType: 'Easy' }, { distanceKm: 2, minutes: 9, runType: 'Tempo' }, { distanceKm: 2, minutes: 10, runType: 'Tempo' }),
    run('2026-10-01', { distanceKm: 20, runType: 'Long' }),
  ];

  it('adds up the sets of a run, but compares pace only within one type', () => {
    expect(runsOf(workouts, buildCatalog()).map(r => r.km)).toEqual([20, 5, 10, 11.1]);
    expect(runsOf(workouts, buildCatalog(), 'Tempo').map(r => [r.km, r.minutes])).toEqual([[4, 19]]);
    // The run without a time has no pace.
    expect(runsOf(workouts, buildCatalog(), 'Long').map(r => r.km)).toEqual([10, 11.1]);
  });

  it('notices a run more than 10% longer than the longest in the 30 days before', () => {
    const runs = runsOf(workouts, buildCatalog());
    expect(runs.map(r => bigStep(r, runs))).toEqual([null, null, 5, 10]);
    expect(bigStep({ ...runs[3], km: 11 }, runs)).toBeNull();
  });

  it('draws pace lines at round seconds', () => {
    expect(paceTicks(6, 6.6).map(m => Math.round(m * 60))).toEqual([360, 380, 400]);
    expect(paceTicks(6, 6).map(m => Math.round(m * 60))).toEqual([360, 370]);
  });
});
