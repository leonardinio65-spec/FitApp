import { expect, it } from 'vitest';
import { buildCatalog } from './catalog';
import { acceptPlan, linkOf, readLink } from './sharedPlan';
import { CustomExercise, Plan } from './workout';

const sled: CustomExercise = { id: 'own-1', name: 'Schlitten schieben ä', group: 'Legs', load: 'total', main: ['Quads'], helpers: ['Glutes'] };
const plan: Plan = {
  id: 'p', name: 'Legs & more', items: [
    { exerciseId: 'squat', sets: [{ setType: 'Warm-up', weight: 40, reps: 8 }, { setType: 'Work', weight: 60, reps: 5 }] },
    { exerciseId: 'own-1', sets: [] },
    { exerciseId: 'running', sets: [{ setType: 'Work', distanceKm: 5.5, runType: 'Tempo' }] },
  ],
};
const mine = buildCatalog([sled]);
const friend = buildCatalog();
const link = linkOf(plan, mine, [sled], 'https://example.com/');
const hash = link.slice(link.indexOf('#'));
const encode = (value: unknown) => `#plan=${btoa(JSON.stringify(value))}`;

it('sends a plan without the weights and without ids of the sender', () => {
  const shared = readLink(hash, friend)!;
  expect(shared.name).toBe('Legs & more');
  expect(shared.items[0]).toEqual({ exercise: 'squat', sets: [{ setType: 'Warm-up', reps: 8 }, { setType: 'Work', reps: 5 }] });
  expect(shared.items[2].sets).toEqual([{ setType: 'Work', distanceKm: 5.5, runType: 'Tempo' }]);

  const { plan: added, exercises } = acceptPlan(shared, friend);
  expect(added.id).not.toBe('p');
  expect(exercises).toEqual([{ ...sled, id: exercises[0].id }]);
  expect(exercises[0].id).not.toBe('own-1');
  expect(added.items.map(i => i.exerciseId)).toEqual(['squat', exercises[0].id, 'running']);
});

it('uses an own exercise with the same name and type again', () => {
  const shared = readLink(hash, friend)!;
  const theirs = { ...sled, id: 'theirs' };
  expect(acceptPlan(shared, buildCatalog([theirs]))).toMatchObject({ exercises: [], plan: { items: [{}, { exerciseId: 'theirs' }, {}] } });
  expect(acceptPlan(shared, buildCatalog([{ ...theirs, load: 'machine' }])).exercises).toHaveLength(1);
});

it('refuses links that are broken or made up', () => {
  expect(readLink('', friend)).toBeNull();
  expect(readLink(hash.slice(0, -9), friend)).toBeNull();
  expect(readLink(encode([2, 'A', [['squat', []]], []]), friend)).toBeNull();
  expect(readLink(encode([1, '', [['squat', []]], []]), friend)).toBeNull();
  expect(readLink(encode([1, 'A', [], []]), friend)).toBeNull();
  expect(readLink(encode([1, 'A', [['unknown', []]], []]), friend)).toBeNull();
  expect(readLink(encode([1, 'A', [[0, []]], [{ name: 'X', group: 'Legs', load: 'total', main: ['Nothing'] }]]), friend)).toBeNull();
  expect(readLink(encode([1, 'A', [['squat', [{ setType: '?', reps: -3, weight: 50, bad: 1 }]]], []]), friend)!.items[0].sets).toEqual([{ setType: 'Work' }]);
});
