import { describe, expect, it } from 'vitest';
import {
  addExercise, addSet, applyShortcut, editWorkout, finishDraft, lastSetsOf, moveExercise, parseSetsShortcut, removeExercise, removeSet,
  repeatWorkout, startEmpty, startFromPlan, undoRemove, updateSet,
} from './draft';
import { getLibraryExercise } from './exerciseLibrary';
import { Workout } from './workout';

const loadOf = (id: string) => getLibraryExercise(id)?.load;
const today = '2026-12-27';
const finish = (draft: Parameters<typeof finishDraft>[0]) => finishDraft(draft, loadOf, today);

const push: Workout = {
  id: 'w1', name: 'Push', date: '2026-12-20', createdAt: 5, durationMin: 60, hardness: 7, note: 'Felt strong', old: { sleepHours: 7 },
  sets: [
    { id: 'a', exerciseId: 'bench-press', setType: 'Warm-up', weight: 40, reps: 10 },
    { id: 'b', exerciseId: 'bench-press', setType: 'Work', weight: 60, reps: 8, rpe: 8 },
    { id: 'c', exerciseId: 'bench-press', setType: 'Failure', weight: 62.5, reps: 6 },
    { id: 'd', exerciseId: 'pull-up', setType: 'Work', weight: 0, reps: 9 },
    { id: 'e', exerciseId: 'running', setType: 'Work', distanceKm: 5, minutes: 27.5, runType: 'Easy' },
  ],
};

describe('starting a workout', () => {
  it('repeats a training without copying results of that day', () => {
    const draft = repeatWorkout(push, today);
    expect(draft.id).not.toBe('w1');
    expect(draft).toMatchObject({ name: 'Push', date: today, durationMin: '', hardness: null, note: '' });
    expect(draft.old).toBeUndefined();
    const [bench, , run] = draft.exercises;
    expect(bench.sets.map(s => [s.setType, s.weight, s.reps, s.rpe])).toEqual([
      ['Warm-up', '40', '10', ''], ['Work', '60', '8', ''], ['Work', '62.5', '6', ''],
    ]);
    expect(bench.sets.map(s => s.id)).not.toContain('a');
    expect(run.sets[0]).toMatchObject({ distanceKm: '5', minutes: '', runType: 'Easy' });
  });

  it('fills a plan with planned numbers, then with last time', () => {
    const draft = startFromPlan({
      id: 'p', name: 'Plan', items: [
        { exerciseId: 'bench-press', sets: [{ setType: 'Warm-up', weight: 20, reps: 10 }, { reps: 5 }, { reps: 5, weight: 70 }, { reps: 5 }] },
        { exerciseId: 'pull-up', sets: [] },
        { exerciseId: 'squat', sets: [] },
      ],
    }, today, [push]);
    expect(draft.planId).toBe('p');
    expect(draft.exercises[0].sets.map(s => [s.weight, s.reps])).toEqual([['20', '10'], ['60', '5'], ['70', '5'], ['62.5', '5']]);
    expect(draft.exercises[1].sets.map(s => s.reps)).toEqual(['9']);
    expect(draft.exercises[2].sets).toHaveLength(1);
  });

  it('takes last time from the latest training up to the chosen date', () => {
    const at = (id: string, date: string, createdAt: number, reps: number): Workout =>
      ({ id, name: id, date, createdAt, sets: [{ id: `${id}s`, exerciseId: 'squat', reps, weight: 1 }] });
    const list = [at('x', '2026-12-01', 1, 1), at('late', '2026-12-10', 9, 3), at('early', '2026-12-10', 2, 2), at('future', '2026-12-26', 3, 4)];
    expect(lastSetsOf(list, 'squat', '2026-12-11')[0].reps).toBe(3);
    expect(lastSetsOf(list, 'squat', '2026-11-01')).toEqual([]);
  });
});

describe('editing', () => {
  it('opens and saves a workout without changing anything', () => {
    expect(finish(editWorkout(push)).workout).toEqual(push);
  });

  it('puts a removed set or exercise back and keeps what was typed since', () => {
    let draft = editWorkout(push);
    const [bench, pullUp] = draft.exercises;
    const one = removeSet(draft, bench.key, 'b');
    expect(one.draft.exercises[0].sets.map(s => s.id)).toEqual(['a', 'c']);
    draft = undoRemove(updateSet(one.draft, bench.key, 'c', { reps: '7' }), one.removed!);
    expect(draft.exercises[0].sets.map(s => [s.id, s.reps])).toEqual([['a', '10'], ['b', '8'], ['c', '7']]);

    const two = removeExercise(draft, pullUp.key);
    expect(two.draft.exercises).toHaveLength(2);
    expect(undoRemove(two.draft, two.removed!)).toEqual(draft);
    expect(removeSet(draft, bench.key, 'nope').removed).toBeNull();
  });

  it('adds sets with the previous numbers but no RPE', () => {
    let draft = addExercise(startEmpty('Push', today), 'bench-press', [push]);
    const { key } = draft.exercises[0];
    expect(draft.exercises[0].sets).toHaveLength(3);
    draft = updateSet(draft, key, draft.exercises[0].sets[2].id, { rpe: '9', setType: 'Failure' });
    draft = addSet(draft, key);
    expect(draft.exercises[0].sets[3]).toMatchObject({ weight: '62.5', reps: '6', rpe: '', setType: 'Work' });
  });

  it('reads the typing shortcut', () => {
    const read = (text: string, load = 'total' as const) => parseSetsShortcut(text, load, 'kg')?.map(s => [s.reps, s.weight]);
    expect(read('3 × 8 × 60 kg')).toEqual([['8', '60'], ['8', '60'], ['8', '60']]);
    expect(read('2x5x62,5')).toEqual([['5', '62.5'], ['5', '62.5']]);
    expect(read('1 X 12')).toEqual([['12', '']]);
    expect(parseSetsShortcut('2x45', 'time', 'kg')?.map(s => [s.seconds, s.reps])).toEqual([['45', ''], ['45', '']]);
    for (const bad of ['', '8', '0x8', '3x0', '99x8', '3x8x60 lb', 'three']) expect(read(bad), bad).toBeUndefined();
    expect(parseSetsShortcut('3x8', 'run', 'kg')).toBeNull();
  });
});

it('replaces work sets with quick entry, keeps warm-ups, can be undone, and moves exercises', () => {
  let draft = addExercise(startEmpty('Test', today), 'squat', []);
  const { key } = draft.exercises[0];
  draft = updateSet(draft, key, draft.exercises[0].sets[0].id, { setType: 'Warm-up', weight: '40', reps: '8' });
  draft = applyShortcut(draft, key, '2x5x80', 'total')!.draft;
  const second = applyShortcut(draft, key, '1x3x90', 'total')!;
  expect(second.draft.exercises[0].sets.map(s => [s.reps, s.weight])).toEqual([['8', '40'], ['3', '90']]);
  expect(undoRemove(second.draft, second.removed)).toEqual(draft);
  expect(applyShortcut(draft, key, 'three', 'total')).toBeNull();

  draft = addExercise(draft, 'dip', []);
  const order = (d: typeof draft) => d.exercises.map(e => e.exerciseId);
  expect(order(moveExercise(draft, key, 1))).toEqual(['dip', 'squat']);
  expect(order(moveExercise(draft, key, -1))).toEqual(['squat', 'dip']);
});

describe('finishing', () => {
  const withRow = (exerciseId: string, row: object) => {
    const draft = addExercise(startEmpty('Test', today), exerciseId, []);
    return updateSet(draft, draft.exercises[0].key, draft.exercises[0].sets[0].id, row);
  };
  const fields = (draft: Parameters<typeof finishDraft>[0]) => finish(draft).issues.map(i => i.field);

  it('gives the same workout when finished twice', () => {
    const draft = withRow('squat', { weight: '80', reps: '5' });
    expect(finish(draft)).toEqual(finish(draft));
    expect(finish(draft).workout?.id).toBe(draft.id);
  });

  it('reports a half-filled row instead of dropping it, and leaves out empty rows', () => {
    const draft = withRow('squat', { reps: '5' });
    expect(finish(draft).issues).toMatchObject([{ setId: draft.exercises[0].sets[0].id, field: 'weight', message: 'Set 1 has no weight. Fill it in or delete the set.' }]);
    const ok = withRow('squat', { weight: '80', reps: '5' });
    const { key, sets } = ok.exercises[0];
    const blank = { ...sets[0], id: 'blank', weight: '', reps: '' };
    expect(finish({ ...ok, exercises: [{ key, exerciseId: 'squat', sets: [sets[0], blank] }] }).workout?.sets).toHaveLength(1);
    expect(fields(startEmpty('Test', today))).toEqual(['exercises']);
  });

  it('reports an exercise where nothing is filled in', () => {
    const draft = addExercise(withRow('squat', { weight: '80', reps: '5' }), 'deadlift', []);
    expect(finish(draft).issues).toMatchObject([{ exerciseKey: draft.exercises[1].key, field: 'exercises' }]);
  });

  it('knows what each kind of exercise needs', () => {
    expect(finish(withRow('pull-up', { reps: '9' })).workout?.sets[0]).toMatchObject({ weight: 0, reps: 9 });
    expect(finish(withRow('squat', { weight: '62,5', reps: '5' })).workout?.sets[0].weight).toBe(62.5);
    expect(fields(withRow('assisted-pull-up', { reps: '9' }))).toEqual(['weight']);
    expect(fields(withRow('plank', { weight: '5' }))).toEqual(['seconds']);
    expect(finish(withRow('plank', { reps: '60' })).issues).toEqual([]);
    expect(fields(withRow('running', { distanceKm: '5' }))).toEqual(['minutes']);
    expect(finish(withRow('old-cycling', { distanceKm: '20', minutes: '50' })).issues).toEqual([]);
  });

  it('rejects impossible values', () => {
    expect(fields(withRow('squat', { weight: '80', reps: '0' }))).toEqual(['reps']);
    expect(fields(withRow('squat', { weight: '-5', reps: '2.5', rpe: '11' }))).toEqual(['weight', 'reps', 'rpe']);
    const ok = withRow('squat', { weight: '80', reps: '5' });
    expect(fields({ ...ok, name: ' ', date: '2026-02-30', durationMin: '0' })).toEqual(['name', 'date', 'durationMin']);
    expect(fields({ ...ok, date: '2026-12-28' })).toEqual(['date']);
    expect(fields({ ...ok, note: 'x'.repeat(501) })).toEqual(['note']);
    expect(fields(withRow('squat', { weight: '80', reps: '5', rpe: '8.3' }))).toEqual(['rpe']);
    expect(finish(withRow('squat', { weight: '80', reps: '5', rpe: '8,5' })).workout?.sets[0].rpe).toBe(8.5);
  });
});
