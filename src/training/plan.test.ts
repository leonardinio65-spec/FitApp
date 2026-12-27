import { describe, expect, it } from 'vitest';
import { buildCatalog, findByName } from './catalog';
import { addSet, startFromPlan, updateSet } from './draft';
import { getLibraryExercise } from './exerciseLibrary';
import { addToPlan, copyPlan, editPlan, finishPlan, newPlan, planFromWorkout } from './plan';
import { Plan, Workout } from './workout';

const loadOf = (id: string) => getLibraryExercise(id)?.load;
const today = '2026-12-27';
const workout: Workout = {
  id: 'w', name: 'Pull day', date: '2026-12-20', createdAt: 1, planId: 'old-plan',
  sets: [
    { id: 'a', exerciseId: 'barbell-row', setType: 'Warm-up', weight: 40, reps: 10 },
    { id: 'b', exerciseId: 'barbell-row', setType: 'Failure', weight: 60, reps: 8, rpe: 10 },
    { id: 'c', exerciseId: 'running', setType: 'Work', distanceKm: 5, minutes: 30, runType: 'Easy' },
  ],
};

describe('plans', () => {
  it('makes a plan from a workout without the results of that day', () => {
    const { plan } = finishPlan(planFromWorkout(workout), loadOf);
    expect(plan).toMatchObject({ name: 'Pull day' });
    expect(plan!.id).not.toBe('w');
    expect(plan!.items).toEqual([
      { exerciseId: 'barbell-row', sets: [{ setType: 'Warm-up', weight: 40, reps: 10 }, { setType: 'Work', weight: 60, reps: 8 }] },
      { exerciseId: 'running', sets: [{ setType: 'Work', distanceKm: 5, runType: 'Easy' }] },
    ]);
  });

  it('keeps a plan the same when it is opened and saved', () => {
    const plan: Plan = { id: 'p', name: 'Plan', items: [{ exerciseId: 'barbell-row', sets: [{ setType: 'Work', reps: 8 }, { setType: 'Work', reps: 6 }] }] };
    expect(finishPlan(editPlan(plan), loadOf)).toEqual({ plan, issues: [] });
    expect(copyPlan(plan)).toMatchObject({ name: 'Plan copy', items: plan.items });
    expect(copyPlan(plan).id).not.toBe('p');
  });

  it('leaves the weight open, so starting the plan uses the last training', () => {
    const { plan } = finishPlan({ ...addToPlan(newPlan(), 'barbell-row', [workout], today), name: 'Rows' }, loadOf);
    expect(plan!.items[0].sets).toEqual([{ setType: 'Warm-up', reps: 10 }, { setType: 'Work', reps: 8 }]);
    expect(startFromPlan(plan!, today, [workout]).exercises[0].sets.map(s => s.weight)).toEqual(['40', '60']);
  });

  it('saves one untouched row as "nothing planned"', () => {
    const { plan } = finishPlan({ ...addToPlan(newPlan(), 'squat', [], today), name: 'Legs' }, loadOf);
    expect(plan!.items).toEqual([{ exerciseId: 'squat', sets: [] }]);
  });

  it('says what is wrong', () => {
    expect(finishPlan(newPlan(), loadOf).issues.map(i => i.field)).toEqual(['name', 'exercises']);
    let draft = { ...addToPlan(newPlan(), 'squat', [], today), name: 'Legs' };
    draft = addSet(draft, draft.exercises[0].key);
    const { key, sets } = draft.exercises[0];
    const { plan, issues } = finishPlan(updateSet(draft, key, sets[1].id, { reps: 'many' }), loadOf);
    expect(plan).toBeNull();
    expect(issues).toMatchObject([{ setId: sets[1].id, field: 'reps' }]);
  });
});

it('finds an exercise that already has the name', () => {
  const catalog = buildCatalog([{ id: 'own', name: 'Sled push', group: 'Legs', load: 'total', main: ['Quads'], helpers: [] }], ['pull-up']);
  expect(findByName(catalog, ' pull ups ')?.id).toBe('pull-up');
  expect(findByName(catalog, 'Sled Push')?.id).toBe('own');
  expect(findByName(catalog, 'Sled push', 'own')).toBeUndefined();
  expect(findByName(catalog, ' ')).toBeUndefined();
});
