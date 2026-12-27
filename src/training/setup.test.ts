import { expect, it } from 'vitest';
import { BLANK_GOAL } from './goalForm';
import { backupOf } from './ownBackup';
import { goalOf, needsSetup, setupError, startSetup } from './setup';
import { Profile, Workout } from './workout';

const TODAY = '2026-12-27';
const profile: Profile = { name: 'Ann', unit: 'kg', createdAt: 1, setupDone: false, showRpe: true };
const answers = startSetup('Ann', 'kg');

it('asks only people who are new', () => {
  expect(needsSetup(profile, [])).toBe(true);
  expect(needsSetup({ ...profile, setupDone: true }, [])).toBe(false);
  expect(needsSetup(profile, [{} as Workout])).toBe(false);
});

it('checks one step at a time, and lets weight and goal stay empty', () => {
  expect(setupError({ ...answers, name: '  ' }, TODAY)).toBe('Enter your name');
  expect(setupError(answers, TODAY)).toBe('');
  expect(setupError({ ...answers, step: 1 }, TODAY)).toBe('');
  expect(setupError({ ...answers, step: 2, weight: '68,5kg' }, TODAY)).toContain('such as 68.5');
  expect(setupError({ ...answers, step: 2, weight: '68,5' }, TODAY)).toBe('');
  expect(setupError({ ...answers, step: 2, unit: 'lb', weight: '40' }, TODAY)).toContain('45 to 880 lb');
  expect(setupError({ ...answers, step: 2, unit: 'lb', weight: '150.5' }, TODAY)).toBe('');
  expect(setupError({ ...answers, step: 3 }, TODAY)).toBe('');
  expect(setupError({ ...answers, step: 3, goal: { ...BLANK_GOAL, type: 'weekly-km' } }, TODAY)).toContain('kilometres');
});

it('makes the first goal only when one was chosen', () => {
  expect(goalOf(answers, TODAY)).toBeUndefined();
  expect(goalOf({ ...answers, goal: { ...BLANK_GOAL, type: 'weekly-km', target: '20' } }, TODAY)).toMatchObject({ type: 'weekly-km', target: 20 });
});

it('puts everything into the downloaded file', () => {
  const data = { profile, workouts: [{ id: 'w' } as Workout], plans: [], exercises: [], weights: [{ day: TODAY, kg: 68 }], goals: [] };
  expect(backupOf(data, 'now')).toEqual({ app: 'FitApp', version: 2, exportedAt: 'now', counts: { workouts: 1, plans: 0, exercises: 0, weights: 1, goals: 0 }, ...data });
});
