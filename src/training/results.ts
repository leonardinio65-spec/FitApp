import { estimateOneRepMax, isWorkSet } from './calculations';
import { LoadType } from './exerciseLibrary';
import { byNewest, LoggedSet, Workout } from './workout';

export type ResultKind = 'weight' | 'estimated-max' | 'reps' | 'added-weight' | 'time';

/** What can be compared for an exercise. Assisted sets and runs have no single best number here. */
export function kindsOf(load: LoadType | undefined): ResultKind[] {
  switch (load) {
    case 'total': case 'per-hand': case 'machine': return ['weight', 'estimated-max'];
    case 'added': return ['reps', 'added-weight'];
    case 'time': return ['time'];
    default: return [];
  }
}

export interface ExerciseDay { workout: Workout; sets: LoggedSet[] }

/** Every workout with this exercise, oldest first. */
export const daysOf = (workouts: Workout[], exerciseId: string): ExerciseDay[] =>
  [...workouts].sort(byNewest).reverse()
    .map(workout => ({ workout, sets: workout.sets.filter(s => s.exerciseId === exerciseId) }))
    .filter(d => d.sets.length > 0);

export interface TopSet { value: number; set: LoggedSet }

/** The best work set of one kind, or null when no set has such a result. */
export function topSet(sets: LoggedSet[], load: LoadType, kind: ResultKind): TopSet | null {
  const valueOf = (s: LoggedSet): number | null | undefined => {
    switch (kind) {
      case 'weight': return s.weight;
      case 'estimated-max': return estimateOneRepMax({ setType: s.setType ?? 'Work', weight: s.weight, reps: s.reps, rpe: s.rpe }, load);
      case 'reps': return s.weight ? null : s.reps;
      case 'added-weight': return s.weight;
      case 'time': return s.seconds;
    }
  };
  let top: TopSet | null = null;
  for (const set of sets) {
    if (!isWorkSet({ setType: set.setType ?? 'Work' })) continue;
    const value = valueOf(set);
    if (value && (!top || value > top.value)) top = { value, set };
  }
  return top;
}

/** The best result so far of each kind, with the first workout that reached it. */
export function bestResults(days: ExerciseDay[], load: LoadType) {
  return kindsOf(load).flatMap(kind => {
    let best: (TopSet & { kind: ResultKind; workout: Workout }) | null = null;
    for (const { workout, sets } of days) {
      const top = topSet(sets, load, kind);
      if (top && (!best || top.value > best.value)) best = { ...top, kind, workout };
    }
    return best ?? [];
  });
}
