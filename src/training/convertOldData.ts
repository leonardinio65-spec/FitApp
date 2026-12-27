import { Exercise, WorkoutSession, WorkoutSet, WorkoutTemplate } from '../types';
import { findLibraryExercise, getLibraryExercise } from './exerciseLibrary';

export interface ConvertedSet {
  id: string;
  exerciseId: string;
  setType?: WorkoutSet['setType'];
  weight?: number;
  reps?: number;
  rpe?: number;
  distanceKm?: number;
  minutes?: number;
  calories?: number;
  elevationM?: number;
  runType?: WorkoutSet['runType'];
}

export interface ConvertedWorkout {
  id: string;
  name: string;
  /** Calendar day, YYYY-MM-DD. */
  date: string;
  planId?: string;
  sets: ConvertedSet[];
  /** Old answers kept so nothing is lost. Fatigue isn't the same question as workout hardness, so it isn't reused. */
  old: { sleepHours?: number; readiness?: number; prePainLevel?: number; postPainLevel?: number; fatigue?: number };
}

export interface ConversionResult {
  workouts: ConvertedWorkout[];
  plans: WorkoutTemplate[];
  /** Exercises without an exact match in the library. They keep their old id and name. */
  customExercises: Exercise[];
  report: {
    workouts: number;
    setsBefore: number;
    setsAfter: number;
    /** Sets saved with 0 reps, the old way to "remove" a set. */
    zeroRepSetsRemoved: number;
    /** Possible accidental double saves. Kept, for the user to check. */
    possibleDoubles: { workoutId: string; date: string; exercise: string; sets: number }[];
    /** Dumbbell exercises, where the old app never said if the weight was for one or both. */
    checkDumbbellWeights: string[];
    /** Sets whose exercise was deleted in the old app. */
    deletedExerciseIds: string[];
    unreadableWorkoutIds: string[];
  };
}

type OldSession = Omit<WorkoutSession, 'sets'> & { sets: string | WorkoutSet[] };

const withoutUndefined = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;

const sameSet = (a: ConvertedSet, b: ConvertedSet) =>
  a.weight === b.weight && a.reps === b.reps && a.rpe === b.rpe && a.setType === b.setType;

/** True when a list is the same block twice, unless all sets are equal (3 × 8 at one weight is normal). */
function looksDoubled(sets: ConvertedSet[]) {
  if (sets.length < 4 || sets.length % 2 !== 0 || sets.every(s => sameSet(s, sets[0]))) return false;
  const half = sets.length / 2;
  return sets.slice(0, half).every((s, i) => sameSet(s, sets[half + i]));
}

/** Turns old data into the new format without changing the input, so the original stays as the fallback. */
export function convertOldData(old: {
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  sessions: OldSession[];
}): ConversionResult {
  const newIds = new Map<string, string>();
  const customExercises: Exercise[] = [];
  for (const exercise of old.exercises) {
    const match = findLibraryExercise(exercise.name);
    newIds.set(exercise.id, match?.id ?? exercise.id);
    if (!match) customExercises.push(exercise);
  }

  const deleted = new Set<string>();
  const mapId = (id: string) => {
    const mapped = newIds.get(id);
    if (!mapped) deleted.add(id);
    return mapped ?? id;
  };
  const nameOf = (id: string) =>
    getLibraryExercise(id)?.name ?? customExercises.find(e => e.id === id)?.name ?? id;

  const report: ConversionResult['report'] = {
    workouts: 0, setsBefore: 0, setsAfter: 0, zeroRepSetsRemoved: 0,
    possibleDoubles: [], checkDumbbellWeights: [], deletedExerciseIds: [], unreadableWorkoutIds: [],
  };
  const dumbbell = new Set<string>();
  const workouts: ConvertedWorkout[] = [];

  for (const session of old.sessions) {
    let oldSets: WorkoutSet[];
    try {
      const parsed = typeof session.sets === 'string' ? JSON.parse(session.sets) : session.sets;
      if (!Array.isArray(parsed)) throw new Error('sets is not a list');
      oldSets = parsed;
    } catch {
      report.unreadableWorkoutIds.push(session.id);
      continue;
    }

    report.setsBefore += oldSets.length;
    const kept = oldSets.filter(s => !(s.type === 'strength' && s.reps === 0));
    report.zeroRepSetsRemoved += oldSets.length - kept.length;

    const sets = kept.map((s): ConvertedSet => {
      const exerciseId = mapId(s.exerciseId);
      if (getLibraryExercise(exerciseId)?.load === 'per-hand') dumbbell.add(nameOf(exerciseId));
      return withoutUndefined({
        id: s.id, exerciseId, setType: s.setType, weight: s.weight, reps: s.reps, rpe: s.rpe,
        distanceKm: s.distance, minutes: s.time, calories: s.calories, elevationM: s.elevation, runType: s.runType,
      });
    });

    // The old date field stored midnight UTC, so the UTC day is the day that was picked.
    const date = new Date(session.timestamp).toISOString().slice(0, 10);
    for (const exerciseId of new Set(sets.map(s => s.exerciseId))) {
      const own = sets.filter(s => s.exerciseId === exerciseId && s.reps !== undefined);
      if (looksDoubled(own)) {
        report.possibleDoubles.push({ workoutId: session.id, date, exercise: nameOf(exerciseId), sets: own.length });
      }
    }

    report.setsAfter += sets.length;
    workouts.push(withoutUndefined({
      id: session.id,
      name: session.name,
      date,
      planId: session.templateId || undefined,
      sets,
      old: withoutUndefined({
        sleepHours: session.sleepHours, readiness: session.readiness,
        prePainLevel: session.prePainLevel, postPainLevel: session.postPainLevel,
        fatigue: session.subjectiveFatigue,
      }),
    }));
  }

  const plans = old.templates.map(t => ({ ...t, exerciseIds: [...new Set(t.exerciseIds.map(mapId))] }));

  report.workouts = workouts.length;
  report.checkDumbbellWeights = [...dumbbell];
  report.deletedExerciseIds = [...deleted];
  return { workouts, plans, customExercises, report };
}
