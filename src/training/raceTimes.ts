import { addDays } from './bodyWeight';
import type { Catalog } from './catalog';
import { goalPoints } from './goals';
import { runsOf } from './summary';
import { Workout } from './workout';

export const RACES = [
  { name: '5 km', km: 5 },
  { name: '10 km', km: 10 },
  { name: 'Half marathon', km: 21.0975 },
];

/** Riegel's formula: a run twice as long takes a bit more than twice the time. */
export const riegel = (minutes: number, km: number, targetKm: number) => minutes * (targetKm / km) ** 1.06;

/** Older runs say little about today. */
export const RECENT_DAYS = 42;
/** Shorter runs are too different from a 5 km race. */
export const SHORTEST_KM = 3;
/** From a 10 km run to a half marathon is 2.11 times. Longer jumps are too uncertain to show. */
const LONGEST_JUMP = 2.2;

export interface RaceTime {
  name: string;
  /** A real run of this distance, at most 5% longer. */
  best: { day: string; minutes: number } | null;
  /** From the run that gives the fastest time. */
  estimate: { minutes: number; from: { day: string; km: number; minutes: number } } | null;
}

/** Best real times, and what recent runs suggest. Interval runs are left out of the estimate, because their breaks aren't in the time. */
export function raceTimes(workouts: Workout[], catalog: Catalog, today: string): RaceTime[] {
  const recent = runsOf(workouts, catalog)
    .filter(r => r.workout.date >= addDays(today, -RECENT_DAYS) && r.workout.date <= today && r.km >= SHORTEST_KM)
    .filter(r => r.workout.sets.every(s => !s.distanceKm || (s.minutes && s.runType !== 'Interval' && s.setType !== 'Warm-up')));
  return RACES.map(({ name, km }) => {
    const best = goalPoints({ type: 'run-time', distanceKm: km }, { workouts, weights: [], catalog })
      .reduce<RaceTime['best']>((top, p) => (!top || p.value < top.minutes ? { day: p.day, minutes: p.value } : top), null);
    const estimate = recent.filter(r => km / r.km <= LONGEST_JUMP)
      .map(r => ({ minutes: riegel(r.minutes, r.km, km), from: { day: r.workout.date, km: r.km, minutes: r.minutes } }))
      .reduce<RaceTime['estimate']>((top, e) => (!top || e.minutes < top.minutes ? e : top), null);
    return { name, best, estimate };
  });
}
