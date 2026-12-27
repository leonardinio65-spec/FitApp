import { estimateOneRepMax, isWorkSet } from './calculations';
import { LoadType } from './exerciseLibrary';
import { LoggedSet, Workout } from './workout';

export interface NewRecord {
  exerciseId: string;
  kind: 'weight' | 'reps-at-weight' | 'estimated-max' | 'reps' | 'added-weight' | 'time';
  now: number;
  before: number;
  /** For reps-at-weight. */
  weight?: number;
}

/** A set typed again in the other unit can differ by up to 0.05 kg. That is the same weight, not a record. */
const SAME_KG = 0.05;

const max = (values: number[]) => (values.length > 0 ? Math.max(...values) : 0);

function compare(exerciseId: string, load: LoadType, now: LoggedSet[], past: LoggedSet[]): NewRecord | null {
  const better = (kind: NewRecord['kind'], value: (s: LoggedSet) => number, margin = 0): NewRecord | null => {
    const [a, b] = [max(now.map(value)), max(past.map(value))];
    return a > b + margin ? { exerciseId, kind, now: a, before: b } : null;
  };
  const weight = (s: LoggedSet) => s.weight ?? 0;
  const reps = (s: LoggedSet) => s.reps ?? 0;

  if (load === 'added') return better('added-weight', weight, SAME_KG) ?? better('reps', s => (weight(s) === 0 ? reps(s) : 0));
  if (load === 'time') return better('time', s => s.seconds ?? 0);
  if (load !== 'total' && load !== 'per-hand' && load !== 'machine') return null;

  const heaviest = better('weight', weight, SAME_KG);
  if (heaviest) return heaviest;

  // A weight counts only if it was used before, and more reps with a heavier weight beat it.
  const atWeight = now
    .filter(s => past.some(p => Math.abs(weight(p) - weight(s)) <= SAME_KG))
    .map(s => ({ weight: weight(s), now: reps(s), before: max(past.filter(p => weight(p) >= weight(s) - SAME_KG).map(reps)) }))
    .filter(r => r.now > r.before)
    .sort((a, b) => b.weight - a.weight || b.now - a.now)[0];
  if (atWeight) return { exerciseId, kind: 'reps-at-weight', ...atWeight };

  return better('estimated-max', s => {
    const estimate = estimateOneRepMax({ setType: s.setType ?? 'Work', weight: s.weight, reps: s.reps, rpe: s.rpe }, load);
    return Math.round((estimate ?? 0) * 10) / 10;
  });
}

/**
 * The most important new record per exercise, compared with trainings before this one by training date.
 * The first training with an exercise is the starting point and not a record. Assisted sets and runs have none here.
 */
export function newRecords(workout: Workout, workouts: Workout[], loadOf: (id: string) => LoadType | undefined): NewRecord[] {
  const earlier = workouts.filter(w => w.id !== workout.id &&
    (w.date < workout.date || (w.date === workout.date && w.createdAt < workout.createdAt)));
  const workSets = (sets: LoggedSet[], id: string) =>
    sets.filter(s => s.exerciseId === id && isWorkSet({ setType: s.setType ?? 'Work' }));

  return [...new Set(workout.sets.map(s => s.exerciseId))].flatMap(id => {
    const load = loadOf(id);
    const past = earlier.flatMap(w => workSets(w.sets, id));
    if (!load || past.length === 0) return [];
    return compare(id, load, workSets(workout.sets, id), past) ?? [];
  });
}
