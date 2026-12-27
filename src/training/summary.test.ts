import { describe, expect, it } from 'vitest';
import { averageOn, bigJump, parseBodyWeight } from './bodyWeight';
import { buildCatalog } from './catalog';
import { mondayOf, summariseWeek } from './summary';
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
    expect(['68,5', '68.46', '20', '400'].map(parseBodyWeight)).toEqual([68.5, 68.5, 20, 400]);
    expect(['', '682', '19.9', 'abc'].map(parseBodyWeight)).toEqual([null, null, null, null]);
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
