import { expect, it } from 'vitest';
import { ticksFor } from '../charts/scale';
import { bestResults, daysOf } from './results';
import { LoggedSet, Workout } from './workout';

const day = (date: string, sets: Omit<LoggedSet, 'id' | 'exerciseId'>[]): Workout =>
  ({ id: date, name: 'W', date, createdAt: 0, sets: sets.map((s, i) => ({ ...s, id: `${date}${i}`, exerciseId: 'x' })) });
const values = (workouts: Workout[], load: Parameters<typeof bestResults>[1]) =>
  bestResults(daysOf(workouts, 'x'), load).map(b => [b.kind, Number(b.value.toFixed(2)), b.workout.date]);

it('finds the best weight and estimated maximum, never from a warm-up', () => {
  expect(values([
    day('2026-12-20', [{ setType: 'Work', weight: 70, reps: 3 }]),
    day('2026-12-13', [{ setType: 'Warm-up', weight: 100, reps: 1, rpe: 5 }, { setType: 'Work', weight: 60, reps: 8, rpe: 8 }]),
  ], 'total')).toEqual([
    ['weight', 70, '2026-12-20'],
    // 60 × (1 + (8 + 2) ÷ 30) = 80. The 70 kg set has no RPE, so it gives no estimate.
    ['estimated-max', 80, '2026-12-13'],
  ]);
});

it('keeps reps and added weight apart, and names the first day of a tie', () => {
  expect(values([
    day('2026-12-01', [{ setType: 'Work', weight: 0, reps: 9 }]),
    day('2026-12-08', [{ setType: 'Work', weight: 0, reps: 9 }, { setType: 'Work', weight: 10, reps: 12 }]),
  ], 'added')).toEqual([['reps', 9, '2026-12-01'], ['added-weight', 10, '2026-12-08']]);
});

it('has no best result for assisted sets and runs', () => {
  const workouts = [day('2026-12-01', [{ setType: 'Work', weight: 20, reps: 9 }])];
  expect([values(workouts, 'assisted'), values(workouts, 'run')]).toEqual([[], []]);
});

it('uses round numbers for chart lines', () => {
  expect(ticksFor(60, 80)).toEqual([60, 70, 80]);
  expect(ticksFor(61, 62)).toEqual([61, 61.5, 62]);
  const same = ticksFor(9, 9);
  expect(same[0]).toBeLessThanOrEqual(9);
  expect(same.at(-1)).toBeGreaterThan(9);
});
