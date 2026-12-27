import { describe, expect, it } from 'vitest';
import { applyAnswers, ImportAnswers, onlyNew, readBackup } from './importBackup';

const set = (id: string, exerciseId: string, weight: number | null, reps: number) =>
  ({ id, exerciseId, type: 'strength', weight, reps, rpe: 8, setType: 'Work' });
const session = (id: string, sets: object[], timestamp: number | null = Date.UTC(2026, 2, 5)) =>
  ({ id, name: 'Day', timestamp, sleepHours: 7, readiness: 6, prePainLevel: 0, sets: JSON.stringify(sets) });

const backup = {
  app: 'ProTracker', version: 1, exportedAt: '', counts: {}, bodyWeight: 75,
  exercises: [
    { id: '1', name: 'Bench Press', muscleGroup: 'Chest' },
    { id: '2', name: 'Hammer Curl', muscleGroup: 'Arms' },
    { id: 'x', name: 'Klimmzug eng', muscleGroup: 'Back' },
    { id: 'y', name: 'Sled', muscleGroup: 'Legs' },
  ],
  templates: [{ id: 't', name: 'Mix', exerciseIds: ['x', '1', 'y'] }],
  sessions: [
    session('a', [set('a1', '1', 60, 8), set('a2', '1', 70, 5), set('a3', '1', 60, 8), set('a4', '1', 70, 5), set('a5', '2', 25, 10)]),
    session('b', [set('b1', 'x', null, 7), set('b2', 'y', 80, 10)]),
    session('c', [set('c1', '1', 60, 8)], null),
  ],
  unfinishedWorkout: { sets: [{}, {}] },
};
const text = JSON.stringify(backup);
const answers: ImportAnswers = {
  removeDoubles: true,
  dumbbellWeights: 'both',
  exercises: { x: { sameAs: 'chin-up' }, y: { group: 'Legs', load: 'total', main: ['Quads'], helpers: [] } },
};

describe('importing an old backup', () => {
  it('refuses files that are not a backup', () => {
    for (const bad of ['', 'null', '[]', '{}', JSON.stringify({ ...backup, app: 'Other' }), JSON.stringify({ ...backup, sessions: null })]) {
      expect(readBackup(bad), bad.slice(0, 20)).toBeNull();
    }
  });

  it('reports what needs an answer', () => {
    const preview = readBackup(text)!;
    expect(preview.unfinishedSets).toBe(2);
    expect(preview.report).toMatchObject({
      workouts: 2, unreadableWorkoutIds: ['c'], checkDumbbellWeights: ['Hammer Curl'],
      possibleDoubles: [{ workoutId: 'a', exerciseId: 'bench-press', sets: 4 }],
    });
    expect(preview.customExercises.map(e => e.name)).toEqual(['Klimmzug eng', 'Sled']);
    // An empty weight was saved as null, which must not reach the new database.
    expect(preview.workouts[1].sets[0]).not.toHaveProperty('weight');
  });

  it('follows the answers', () => {
    const data = applyAnswers(readBackup(text)!, answers);
    expect(data.workouts[0].sets.map(s => [s.id, s.weight])).toEqual([['a1', 60], ['a2', 70], ['a5', 12.5]]);
    expect(data.workouts[1].sets.map(s => s.exerciseId)).toEqual(['chin-up', 'y']);
    expect(data.plans[0].items.map(i => i.exerciseId)).toEqual(['chin-up', 'bench-press', 'y']);
    expect(data.exercises).toEqual([{ id: 'y', name: 'Sled', group: 'Legs', load: 'total', main: ['Quads'], helpers: [] }]);

    const kept = applyAnswers(readBackup(text)!, { ...answers, removeDoubles: false, dumbbellWeights: 'one' });
    expect(kept.workouts[0].sets.map(s => s.weight)).toEqual([60, 70, 60, 70, 25]);
  });

  it('asks only what new workouts raise when the file was imported before', () => {
    const preview = readBackup(text)!;
    const nothing = { workoutIds: new Set<string>(), planIds: new Set<string>(), exercises: [] };
    expect(onlyNew(preview, nothing)).toBe(preview);

    const { exercises } = applyAnswers(preview, answers);
    const all = onlyNew(preview, { workoutIds: new Set(['a', 'b']), planIds: new Set(['t']), exercises });
    expect([all.workouts, all.plans, all.customExercises, all.report.possibleDoubles, all.report.checkDumbbellWeights]).toEqual([[], [], [], [], []]);

    // Workout b is left. Sled was saved before, but the answer for the other exercise wasn't.
    const rest = onlyNew(preview, { workoutIds: new Set(['a']), planIds: new Set(['t']), exercises });
    expect(rest.customExercises.map(e => e.name)).toEqual(['Klimmzug eng']);
    expect(rest.report).toMatchObject({ workouts: 2, possibleDoubles: [], checkDumbbellWeights: [] });
    const data = applyAnswers(rest, { ...answers, exercises: { x: { sameAs: 'chin-up' } } });
    expect(data.workouts.map(w => w.sets.map(s => s.exerciseId))).toEqual([['chin-up', 'y']]);
  });

  it('does not guess when an answer is missing', () => {
    const preview = readBackup(text)!;
    expect(() => applyAnswers(preview, { ...answers, exercises: { x: { sameAs: 'chin-up' } } })).toThrow('Sled');
    expect(() => applyAnswers(preview, { ...answers, exercises: { ...answers.exercises, x: { sameAs: 'nope' } } })).toThrow('nope');
  });
});
