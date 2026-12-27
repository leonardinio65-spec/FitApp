import { expect, it } from 'vitest';
import { applyAnswers, onlyNew, readBackup } from './importBackup';
import { answersOf, BLANK_IMPORT, BLANK_OWN, ImportForm, missingFor, questionsOf, reportOf } from './importQuestions';

const set = (id: string, exerciseId: string, weight: number, reps: number) => ({ id, exerciseId, type: 'strength', weight, reps, rpe: 8, setType: 'Work' });
const session = (id: string, sets: object[], timestamp: number | null = Date.UTC(2026, 2, 5)) => ({ id, name: ' ', timestamp, sets: JSON.stringify(sets) });
const read = (change: object = {}) => readBackup(JSON.stringify({
  app: 'ProTracker', version: 1,
  exercises: [
    { id: '1', name: 'Bench Press', muscleGroup: 'Chest' }, { id: 'x', name: 'Schulter KH', muscleGroup: 'Shoulders' }, { id: 'z', name: 'Never done', muscleGroup: 'Legs' },
  ],
  templates: [{ id: 't', name: 'Mix', exerciseIds: ['x', '1', 'gone'] }],
  sessions: [
    session('a', [set('a1', '1', 60, 8), set('a2', '1', 70, 5), set('a3', '1', 60, 8), set('a4', '1', 70, 5), set('a5', '1', 70, 0), set('a6', 'gone', 5, 5)]),
    session('b', [set('b1', 'x', 24, 10)]),
    session('c', [], null),
  ],
  ...change,
}))!;
const own: ImportForm['exercises'][string] = { ...BLANK_OWN, choice: 'own' };

it('asks about dumbbells as soon as an answer needs it', () => {
  const preview = read();
  expect(questionsOf(preview, BLANK_IMPORT).map(q => q.kind)).toEqual(['doubles', 'exercise']);
  const form: ImportForm = { doubles: 'remove', dumbbells: 'both', exercises: { x: { ...own, load: 'per-hand', main: ['Front delts'] } } };
  const questions = questionsOf(preview, form);
  expect(questions[2]).toEqual({ kind: 'dumbbells', names: ['Schulter KH'] });
  expect(questions.map(q => missingFor(q, form))).toEqual([null, null, null]);

  const data = applyAnswers(preview, answersOf(preview, form));
  expect(data.workouts.map(w => [w.name, w.sets.map(s => s.weight)])).toEqual([['Workout', [60, 70, 5]], ['Workout', [12]]]);
  expect(data.exercises).toEqual([{ id: 'x', name: 'Schulter KH', group: 'Shoulders', load: 'per-hand', main: ['Front delts'], helpers: [] }]);
  expect(data.plans[0].items.map(i => i.exerciseId)).toEqual(['x', 'bench-press']);
  expect(questionsOf(preview, { ...form, exercises: { x: { ...own, choice: 'same', sameAs: 'lateral-raise' } } })).toHaveLength(3);
});

it('says what is still missing', () => {
  const question = questionsOf(read(), BLANK_IMPORT)[1];
  const missing = (answer: Partial<typeof own>) => missingFor(question, { ...BLANK_IMPORT, exercises: { x: { ...own, ...answer } } });
  expect(missingFor(question, BLANK_IMPORT)).toBe('');
  expect(missing({ choice: 'same' })).toContain('belongs to');
  expect(missing({})).toContain('what you enter');
  expect(missing({ load: 'total' })).toContain('main muscle');
  expect(missing({ load: 'total', main: ['Chest'] })).toBeNull();
});

it('reports everything that is left out', () => {
  const preview = read({ unfinishedWorkout: { sets: [{}, {}, {}] } });
  expect(reportOf(preview, preview)).toEqual({
    title: 'What changes',
    lines: [
      '6 of 7 sets are brought in. The rest has 0 reps, the old way to remove a set.',
      '1 workout can’t be read, so it is left out.',
      '1 exercise was deleted in the old app. 1 set comes in as “Deleted exercise” and counts for no muscle.',
      'A workout you started but never saved is left out. It has 3 sets.',
      '1 own exercise you never used is left out.',
      'Body weight is not brought in, because the old app often filled in 75 kg by itself.',
    ],
  });
});

it('reports a file that is already here, partly or fully', () => {
  const preview = read();
  const rest = (workouts: string[], plans: string[]) => onlyNew(preview, { workoutIds: new Set(workouts), planIds: new Set(plans), exercises: [] });
  expect(reportOf(preview, rest(['a'], ['t'])).lines).toEqual(['1 workout is new.', '1 workout is already here and stays as it is, with everything you changed since.']);
  expect(reportOf(preview, rest(['a', 'b'], [])).lines[0]).toBe('1 plan is new.');
  expect(reportOf(preview, rest(['a', 'b'], ['t'])).title).toBe('Nothing new in this file');
  expect(reportOf(read({ sessions: [], templates: [] }), read({ sessions: [], templates: [] })).title).toBe('Nothing new in this file');
});
