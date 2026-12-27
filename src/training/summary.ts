import { addDays } from './bodyWeight';
import { isWorkSet, setsPerMuscle } from './calculations';
import type { Catalog } from './catalog';
import { Muscle } from './exerciseLibrary';
import { byNewest, LoggedSet, RunType, Workout } from './workout';

const toTrainingSet = (s: LoggedSet) => ({ ...s, setType: s.setType ?? 'Work' as const });

export const isRun = (s: LoggedSet, catalog: Catalog) => (catalog.loadOf(s.exerciseId) ?? (s.distanceKm ? 'run' : '')) === 'run';
const sum = (sets: LoggedSet[], field: 'distanceKm' | 'minutes') => sets.reduce((total, s) => total + (s[field] ?? 0), 0);

/** A workout can have both gym exercises and a run. */
export function summarise(workout: Workout, catalog: Catalog) {
  const runs = workout.sets.filter(s => isRun(s, catalog));
  const gym = workout.sets.filter(s => !isRun(s, catalog));
  return {
    hasGym: gym.length > 0, hasRun: runs.length > 0, workSets: gym.map(toTrainingSet).filter(isWorkSet).length,
    km: sum(runs, 'distanceKm'), minutes: sum(runs, 'minutes'),
  };
}

/** Weeks run Monday to Sunday. */
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export function summariseWeek(workouts: Workout[], catalog: Catalog, monday: string) {
  const sunday = addDays(monday, 6);
  const week = workouts.filter(w => w.date >= monday && w.date <= sunday);
  const parts = week.map(w => summarise(w, catalog));
  const muscles: Partial<Record<Muscle, number>> = setsPerMuscle(week.flatMap(w => w.sets).flatMap(s => {
    const exercise = catalog.get(s.exerciseId);
    return exercise ? [{ exercise, sets: [toTrainingSet(s)] }] : [];
  }));
  return {
    days: new Set(week.map(w => w.date)).size,
    workSets: parts.reduce((n, p) => n + p.workSets, 0),
    km: parts.reduce((n, p) => n + p.km, 0),
    muscles,
  };
}

export type MuscleLevel = 'none' | 'low' | 'half' | 'reached' | 'far-above' | 'no-target';

/** Without a target, the sets are shown without judging them. */
export function levelOf(sets: number, target = 0): MuscleLevel {
  if (sets === 0) return 'none';
  if (target <= 0) return 'no-target';
  const share = sets / target;
  return share < 0.5 ? 'low' : share < 1 ? 'half' : share <= 1.5 ? 'reached' : 'far-above';
}

export interface Run { workout: Workout; km: number; minutes: number }

/** One run per workout, oldest first. With a type, only the timed sets of that type, because only those can be compared. */
export function runsOf(workouts: Workout[], catalog: Catalog, type?: RunType): Run[] {
  return [...workouts].sort(byNewest).reverse().flatMap(workout => {
    const sets = workout.sets.filter(s => isRun(s, catalog) && s.distanceKm
      && (!type || (s.runType === type && s.minutes && s.setType !== 'Warm-up')));
    return sets.length > 0 ? [{ workout, km: sum(sets, 'distanceKm'), minutes: sum(sets, 'minutes') }] : [];
  });
}

/** The longest run of the 30 days before, when this run is more than 10% longer. */
export function bigStep(run: Run, runs: Run[]): number | null {
  const { date } = run.workout;
  const before = runs.filter(r => r.workout.date < date && r.workout.date >= addDays(date, -30)).map(r => r.km);
  const longest = Math.max(0, ...before);
  return longest > 0 && run.km > longest * 1.1 ? longest : null;
}
