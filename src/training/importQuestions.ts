import { EXERCISE_LIBRARY, getLibraryExercise, LoadType, Muscle } from './exerciseLibrary';
import { Exercise } from '../types';
import { ExerciseAnswer, ImportAnswers, ImportPreview } from './importBackup';

/** The answers while the questions are being asked. Empty or null means not answered yet. */
export interface ImportForm {
  doubles: 'remove' | 'keep' | null;
  dumbbells: 'one' | 'both' | null;
  exercises: Record<string, OwnForm>;
}
export interface OwnForm { choice: 'same' | 'own'; sameAs: string; load: LoadType | ''; main: Muscle[]; helpers: Muscle[] }

export const BLANK_IMPORT: ImportForm = { doubles: null, dumbbells: null, exercises: {} };
export const BLANK_OWN: Omit<OwnForm, 'choice'> = { sameAs: '', load: '', main: [], helpers: [] };

export type Question =
  | { kind: 'doubles' }
  | { kind: 'exercise'; exercise: Exercise }
  /** `names` are the exercises with old dumbbell weights. */
  | { kind: 'dumbbells'; names: string[] };

/**
 * One question after the other. The dumbbell weights come last, because an answer about an own exercise
 * can be the first one that needs them.
 */
export function questionsOf({ report, customExercises, workouts }: ImportPreview, form: ImportForm): Question[] {
  const answered = customExercises.filter(({ id }) => {
    const own = form.exercises[id];
    const load = own?.choice === 'same' ? getLibraryExercise(own.sameAs)?.load : own?.load;
    return load === 'per-hand' && workouts.some(w => w.sets.some(s => s.exerciseId === id));
  });
  const names = [...new Set([...report.checkDumbbellWeights, ...answered.map(e => e.name)])];
  return [
    ...(report.possibleDoubles.length > 0 ? [{ kind: 'doubles' as const }] : []),
    ...customExercises.map(exercise => ({ kind: 'exercise' as const, exercise })),
    ...(names.length > 0 ? [{ kind: 'dumbbells' as const, names }] : []),
  ];
}

/** What is still missing, in words. Null when the question is answered. Empty when nothing is chosen yet. */
export function missingFor(question: Question, form: ImportForm): string | null {
  if (question.kind === 'doubles') return form.doubles ? null : '';
  if (question.kind === 'dumbbells') return form.dumbbells ? null : '';
  const own = form.exercises[question.exercise.id];
  if (!own) return '';
  if (own.choice === 'same') return own.sameAs ? null : 'Choose the exercise it belongs to';
  if (!own.load) return 'Choose what you enter for it';
  return own.load !== 'run' && own.main.length === 0 ? 'Choose at least one main muscle' : null;
}

/** Runs belong to runs only: sets with reps have no distance. */
export const fitsRun = (exercise: Exercise, load: LoadType) => (exercise.muscleGroup === 'Cardio') || load !== 'run';

/** Only for a form in which every question is answered. */
export function answersOf(preview: ImportPreview, form: ImportForm): ImportAnswers {
  const groups = new Set(EXERCISE_LIBRARY.map(e => e.group));
  const answerFor = ({ id, muscleGroup }: Exercise): ExerciseAnswer => {
    const { choice, sameAs, load, main, helpers } = form.exercises[id];
    if (choice === 'same') return { sameAs };
    const group = groups.has(muscleGroup) ? muscleGroup : EXERCISE_LIBRARY.find(e => e.main.includes(main[0]))?.group ?? 'Cardio';
    return load === 'run' ? { group, load, main: [], helpers: [] } : { group, load: load as LoadType, main, helpers };
  };
  return {
    removeDoubles: form.doubles === 'remove',
    dumbbellWeights: form.dumbbells ?? 'one',
    exercises: Object.fromEntries(preview.customExercises.map(e => [e.id, answerFor(e)])),
  };
}

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** What the import will do, before anything is saved. `full` is the whole file, `rest` what isn't in the app yet. */
export function reportOf(full: ImportPreview, rest: ImportPreview): { title: string; lines: string[] } {
  const { report } = full;
  const [all, fresh] = [full.workouts.length, rest.workouts.length];
  if (fresh === 0 && rest.plans.length === 0) {
    return {
      title: 'Nothing new in this file',
      lines: [all === 0 ? 'It has no workouts and no plans that can be brought in.' : `${all === 1 ? 'The only workout is' : `All ${count(all, 'workout')} are`} already in the app. Nothing changes.`],
    };
  }
  if (fresh < all) {
    const here = all - fresh;
    return {
      title: 'Part of this file is already here',
      lines: [
        ...(fresh > 0 ? [`${count(fresh, 'workout is', 'workouts are')} new.`] : [`${count(rest.plans.length, 'plan is', 'plans are')} new.`]),
        `${count(here, 'workout is', 'workouts are')} already here and ${here === 1 ? 'stays as it is' : 'stay as they are'}, with everything you changed since.`,
      ],
    };
  }

  const deleted = new Set(report.deletedExerciseIds);
  const deletedSets = full.workouts.flatMap(w => w.sets).filter(s => deleted.has(s.exerciseId));
  const deletedCount = new Set(deletedSets.map(s => s.exerciseId)).size;
  const unreadable = report.unreadableWorkoutIds.length;
  const lines = [
    report.zeroRepSetsRemoved > 0 && `${report.setsAfter.toLocaleString('en-US')} of ${count(report.setsBefore, 'set')} are brought in. The rest has 0 reps, the old way to remove a set.`,
    unreadable > 0 && `${count(unreadable, 'workout')} can’t be read, so ${unreadable === 1 ? 'it is' : 'they are'} left out.`,
    deletedCount > 0 && `${count(deletedCount, 'exercise was', 'exercises were')} deleted in the old app. ${count(deletedSets.length, 'set comes', 'sets come')} in as “Deleted exercise” and ${deletedSets.length === 1 ? 'counts' : 'count'} for no muscle.`,
    full.unfinishedSets > 0 && `A workout you started but never saved is left out. It has ${count(full.unfinishedSets, 'set')}.`,
    full.unusedExercises > 0 && `${count(full.unusedExercises, 'own exercise')} you never used ${full.unusedExercises === 1 ? 'is' : 'are'} left out.`,
  ].filter(line => typeof line === 'string');
  return {
    title: lines.length > 0 ? 'What changes' : 'Nothing is left out',
    lines: [
      ...(lines.length > 0 ? lines : [`${count(all, 'workout')} and ${count(report.setsAfter, 'set')} are brought in.`]),
      'Body weight is not brought in, because the old app often filled in 75 kg by itself.',
    ],
  };
}
