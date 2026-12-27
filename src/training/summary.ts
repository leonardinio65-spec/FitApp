import { addDays } from './bodyWeight';
import { isWorkSet, setsPerMuscle } from './calculations';
import type { Catalog } from './catalog';
import { Muscle } from './exerciseLibrary';
import { LoggedSet, Workout } from './workout';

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
