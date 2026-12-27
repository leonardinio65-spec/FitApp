import { SetType } from '../types';
import { LibraryExercise, LoadType, Muscle } from './exerciseLibrary';

export interface TrainingSet {
  setType: SetType;
  /** Meaning depends on the exercise's LoadType. */
  weight?: number;
  reps?: number;
  rpe?: number;
}

/** Estimates get unreliable above this many reps, counting the reps left in reserve. */
export const MAX_REPS_FOR_ESTIMATE = 10;

const ESTIMATE_LOADS: LoadType[] = ['total', 'per-hand', 'machine'];

export const isWorkSet = (set: TrainingSet) => set.setType !== 'Warm-up';

/**
 * Estimated one-rep max: weight × (1 + (reps + reps left) / 30), where reps left = 10 − RPE.
 * Returns null when an honest estimate isn't possible: warm-ups, no RPE, too many reps,
 * or exercises where the typed weight isn't the whole load.
 */
export function estimateOneRepMax(set: TrainingSet, load: LoadType): number | null {
  const { weight, reps } = set;
  const rpe = set.rpe ?? (set.setType === 'Failure' ? 10 : undefined);
  if (!isWorkSet(set) || !ESTIMATE_LOADS.includes(load)) return null;
  if (!weight || weight <= 0 || !reps || reps < 1 || rpe === undefined || rpe < 1 || rpe > 10) return null;

  const repsToFailure = reps + (10 - rpe);
  if (repsToFailure > MAX_REPS_FOR_ESTIMATE) return null;
  return repsToFailure === 1 ? weight : weight * (1 + repsToFailure / 30);
}

/** Weight × reps of work sets. Only meaningful within one exercise, so it is null for body weight loads. */
export function workVolume(sets: TrainingSet[], load: LoadType): number | null {
  if (!ESTIMATE_LOADS.includes(load)) return null;
  return sets.filter(isWorkSet).reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0);
}

/** Work sets per muscle: 1 for each main muscle, 0.5 for each helper. */
export function setsPerMuscle(
  entries: { exercise: Pick<LibraryExercise, 'main' | 'helpers'>; sets: TrainingSet[] }[],
): Partial<Record<Muscle, number>> {
  const totals: Partial<Record<Muscle, number>> = {};
  for (const { exercise, sets } of entries) {
    const count = sets.filter(isWorkSet).length;
    if (count === 0) continue;
    exercise.main.forEach(m => { totals[m] = (totals[m] ?? 0) + count; });
    exercise.helpers.forEach(m => { totals[m] = (totals[m] ?? 0) + count * 0.5; });
  }
  return totals;
}
