import { expect, it } from 'vitest';
import { buildCatalog } from './catalog';
import { loadWeeks, trainingLoad, usualLoad } from './load';
import { raceTimes, riegel } from './raceTimes';
import { LoggedSet, Workout } from './workout';

const workout = (date: string, rest: Partial<Workout> = {}): Workout => ({ id: date, name: 'W', date, createdAt: 0, sets: [], ...rest });

it('multiplies hardness and minutes, only when both are known', () => {
  expect(trainingLoad(workout('2026-12-21', { hardness: 7, durationMin: 60 }))).toBe(420);
  expect(trainingLoad(workout('2026-12-21', { hardness: 0, durationMin: 60 }))).toBe(0);
  expect(trainingLoad(workout('2026-12-21', { hardness: 7 }))).toBeNull();
  expect(trainingLoad(workout('2026-12-21', { durationMin: 60 }))).toBeNull();
});

it('adds up the load from Monday to Sunday and says what is left out', () => {
  const workouts = [
    workout('2026-12-28', { hardness: 5, durationMin: 30 }), workout('2026-12-27', { hardness: 4, durationMin: 50 }),
    workout('2026-12-21', { hardness: 7, durationMin: 60 }), workout('2026-12-22', { hardness: 7 }),
  ];
  expect(loadWeeks(workouts, '2026-12-28', 2)).toEqual([
    { monday: '2026-12-21', load: 620, counted: 2, missing: 1 },
    { monday: '2026-12-28', load: 150, counted: 1, missing: 0 },
  ]);
});

it('compares with the 4 finished weeks before, or not at all', () => {
  const four = ['2026-11-30', '2026-12-07', '2026-12-21'].map(d => workout(d, { hardness: 5, durationMin: 80 }));
  const now = workout('2026-12-28', { hardness: 9, durationMin: 90 });
  // 400 + 400 + 0 (a rest week) + 400, divided by 4
  expect(usualLoad([now, ...four], '2026-12-28')).toBe(300);
  // The first training was only three weeks ago.
  expect(usualLoad([now, ...four.slice(1)], '2026-12-28')).toBeNull();
  expect(usualLoad([now, ...four, workout('2026-12-23', { hardness: 5 })], '2026-12-28')).toBeNull();
  expect(usualLoad([], '2026-12-28')).toBeNull();
});

it('estimates race times with Riegel’s formula', () => {
  // 2 to the power of 1.06 is 2.0849
  expect(riegel(25, 5, 10)).toBeCloseTo(52.12, 2);
  expect(riegel(50, 10, 5)).toBeCloseTo(23.98, 2);
});

it('takes the best real time and a fair recent run', () => {
  const run = (date: string, distanceKm: number, minutes: number | undefined, runType: LoggedSet['runType'] = 'Easy') =>
    workout(date, { sets: [{ id: date, exerciseId: 'running', distanceKm, minutes, runType }] });
  const times = (...workouts: Workout[]) => raceTimes(workouts, buildCatalog(), '2026-12-28');

  const [five, ten, half] = times(run('2026-06-01', 5.2, 26), run('2026-12-20', 5, 28), run('2026-12-22', 4, 15, 'Interval'), run('2026-12-23', 2, 8), run('2026-12-24', 6, undefined));
  expect(five.best).toEqual({ day: '2026-06-01', minutes: 26 });
  // The faster run in June is too old, the interval run and the 2 km run don't count.
  expect(five.estimate).toEqual({ minutes: 28, from: { day: '2026-12-20', km: 5, minutes: 28 } });
  expect(ten.best).toBeNull();
  expect(ten.estimate!.minutes).toBeCloseTo(58.38, 2);
  // 5 km says too little about a half marathon, 10 km is enough.
  expect(half.estimate).toBeNull();
  expect(times(run('2026-12-20', 10, 55))[2].estimate!.minutes).toBeCloseTo(121.35, 1);
});
