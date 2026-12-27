import { Exercise, WorkoutTemplate } from '../types';
import type { Backup } from './backup';
import { ConversionResult, convertOldData } from './convertOldData';
import { getLibraryExercise } from './exerciseLibrary';
import { CustomExercise, Plan, Workout } from './workout';

/** The conversion and its report, before the questions are answered. Nothing is saved yet. */
export interface ImportPreview extends ConversionResult {
  /** Sets in a workout that was started but never saved in the old app. They are not imported. */
  unfinishedSets: number;
  /** Own exercises without a set or a plan. They are left out, so nobody has to answer for them. */
  unusedExercises: number;
  /** Own exercises saved by an earlier import. They need no answer. */
  knownExercises: CustomExercise[];
}

export type ExerciseAnswer = { sameAs: string } | Pick<CustomExercise, 'group' | 'load' | 'main' | 'helpers'>;

export interface ImportAnswers {
  /** For possibleDoubles: leave out the second copy. */
  removeDoubles: boolean;
  /** For checkDumbbellWeights: 'both' means the old numbers were for two dumbbells together. */
  dumbbellWeights: 'one' | 'both';
  /** One answer for each exercise in customExercises, by id. */
  exercises: Record<string, ExerciseAnswer>;
}

export interface ImportData {
  workouts: Workout[];
  plans: Plan[];
  exercises: CustomExercise[];
}

const usedIds = ({ workouts, plans }: Pick<ImportPreview, 'workouts' | 'plans'>) =>
  new Set([...workouts.flatMap(w => w.sets), ...plans.flatMap(p => p.items)].map(x => x.exerciseId));

/** Null when the text isn't a backup from the old app. */
export function readBackup(text: string): ImportPreview | null {
  let backup: Backup;
  try {
    backup = JSON.parse(text);
  } catch {
    return null;
  }
  const lists = [backup?.exercises, backup?.templates, backup?.sessions];
  if (backup?.app !== 'ProTracker' || backup.version !== 1 || !lists.every(Array.isArray)) return null;

  const unfinished = (backup.unfinishedWorkout as { sets?: unknown } | null)?.sets;
  const converted = convertOldData({
    exercises: backup.exercises as unknown as Exercise[],
    templates: backup.templates as unknown as WorkoutTemplate[],
    sessions: backup.sessions as unknown as Parameters<typeof convertOldData>[0]['sessions'],
  });
  const used = usedIds(converted);
  const customExercises = converted.customExercises.filter(e => used.has(e.id));
  return {
    ...converted,
    customExercises,
    unusedExercises: converted.customExercises.length - customExercises.length,
    unfinishedSets: Array.isArray(unfinished) ? unfinished.length : 0,
    knownExercises: [],
  };
}

/**
 * For a file that was imported before, fully or partly: keeps only what isn't in the app yet,
 * and only the questions that this rest raises. The counts in the report stay those of the whole file.
 */
export function onlyNew(
  preview: ImportPreview, existing: { workoutIds: Set<string>; planIds: Set<string>; exercises: CustomExercise[] },
): ImportPreview {
  const { workoutIds, planIds, exercises } = existing;
  if (workoutIds.size + planIds.size + exercises.length === 0) return preview;

  const workouts = preview.workouts.filter(w => !workoutIds.has(w.id));
  const plans = preview.plans.filter(p => !planIds.has(p.id));
  const usedInSets = new Set(workouts.flatMap(w => w.sets.map(s => s.exerciseId)));
  const used = usedIds({ workouts, plans });
  const known = new Set(exercises.map(e => e.id));
  const perHand = [...usedInSets].flatMap(id => {
    const exercise = getLibraryExercise(id) ?? exercises.find(e => e.id === id);
    return exercise?.load === 'per-hand' ? [exercise.name] : [];
  });

  return {
    ...preview,
    workouts,
    plans,
    customExercises: preview.customExercises.filter(e => used.has(e.id) && !known.has(e.id)),
    knownExercises: exercises,
    report: {
      ...preview.report,
      possibleDoubles: preview.report.possibleDoubles.filter(d => !workoutIds.has(d.workoutId)),
      checkDumbbellWeights: perHand,
    },
  };
}

/** The database refuses empty names and names over 100 letters. */
const nameFor = (name: string, fallback: string) => String(name ?? '').trim().slice(0, 100) || fallback;

/** Throws when an exercise has no usable answer, because its numbers would be wrong. */
export function applyAnswers(preview: ImportPreview, answers: ImportAnswers): ImportData {
  const newId = new Map<string, string>();
  const exercises: CustomExercise[] = [];
  for (const { id, name } of preview.customExercises) {
    const answer = answers.exercises[id];
    if (!answer) throw new Error(`No answer for exercise ${name}`);
    if ('sameAs' in answer) {
      if (!getLibraryExercise(answer.sameAs)) throw new Error(`Unknown exercise ${answer.sameAs}`);
      newId.set(id, answer.sameAs);
    } else {
      const { group, load, main, helpers } = answer;
      if (load !== 'run' && main.length === 0) throw new Error(`No main muscle for exercise ${name}`);
      exercises.push({ id, name: nameFor(name, 'Exercise'), group, load, main, helpers });
    }
  }
  const mapId = (id: string) => newId.get(id) ?? id;
  const isPerHand = (id: string) => (getLibraryExercise(id) ?? [...exercises, ...preview.knownExercises].find(e => e.id === id))?.load === 'per-hand';

  const workouts = preview.workouts.map(workout => {
    const copies = new Set<string>();
    if (answers.removeDoubles) {
      for (const double of preview.report.possibleDoubles.filter(d => d.workoutId === workout.id)) {
        const own = workout.sets.filter(s => s.exerciseId === double.exerciseId && s.reps !== undefined);
        own.slice(own.length / 2).forEach(s => copies.add(s.id));
      }
    }
    const sets = workout.sets.filter(s => !copies.has(s.id)).map(s => {
      const exerciseId = mapId(s.exerciseId);
      const halve = answers.dumbbellWeights === 'both' && s.weight !== undefined && isPerHand(exerciseId);
      return { ...s, exerciseId, ...(halve && { weight: s.weight! / 2 }) };
    });
    return { ...workout, name: nameFor(workout.name, 'Workout'), sets };
  });

  // A deleted exercise can't be trained, so plans leave it out.
  const deleted = new Set(preview.report.deletedExerciseIds);
  const plans = preview.plans.map(plan => ({
    ...plan,
    name: nameFor(plan.name, 'Plan'),
    items: [...new Set(plan.items.map(i => mapId(i.exerciseId)))].filter(id => !deleted.has(id)).map(exerciseId => ({ exerciseId, sets: [] })),
  }));

  return { workouts, plans, exercises };
}
