import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, Firestore, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { convertOldData } from '../src/training/convertOldData';
import { buildCatalog } from '../src/training/catalog';
import { BLANK_GOAL, changeMeasure, finishGoal, GoalForm } from '../src/training/goalForm';
import {
  deleteAllData, deleteGoal, deletePlan, deleteWeight, importData, isGuest, loadProfile, saveExercise, saveGoal, savePlan, saveWeight, saveWorkout, updateProfile,
  watchExercises, watchGoals, watchPlans, watchProfile, watchWeights,
} from '../src/training/storage';
import { CustomExercise, Goal, Plan, Profile, Workout } from '../src/training/workout';

let env: RulesTestEnvironment;
const as = (uid: string, email: string, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore() as unknown as Firestore;

const workout: Workout = {
  id: 'w', name: 'Push', date: '2026-12-27', createdAt: 1, durationMin: 60, hardness: 7, note: 'Good',
  sets: [{ id: 's', exerciseId: 'squat', setType: 'Work', weight: 80, reps: 5 }],
};

/** The first answer of a watch function. */
const first = <T>(watch: (onChange: (value: T) => void, onError: (error: Error) => void) => () => void) =>
  new Promise<T>((resolve, reject) => { const stop = watch(value => { resolve(value); setTimeout(() => stop()); }, reject); });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-fitapp', firestore: { rules: readFileSync('firestore.new.rules', 'utf8') },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    for (const email of ['ann@example.com', 'bob@example.com']) {
      await context.firestore().doc(`guests/${email}`).set({});
    }
  });
});
afterAll(() => env.cleanup());

it('saves a workout once, however often it is saved', async () => {
  const ann = as('ann', 'Ann@Example.com');
  await assertSucceeds(saveWorkout(ann, 'ann', workout));
  await assertSucceeds(saveWorkout(ann, 'ann', { ...workout, name: 'Push day' }));
  const saved = await getDocs(collection(ann, 'users/ann/workouts'));
  expect(saved.docs.map(d => d.data())).toEqual([{ ...workout, name: 'Push day' }]);
  await assertSucceeds(deleteDoc(doc(ann, 'users/ann/workouts/w')));
});

it('keeps guests out of each other\'s data', async () => {
  await saveWorkout(as('ann', 'ann@example.com'), 'ann', workout);
  const bob = as('bob', 'bob@example.com');
  await assertFails(getDoc(doc(bob, 'users/ann')));
  await assertFails(getDocs(collection(bob, 'users/ann/workouts')));
  await assertFails(getDocs(collection(bob, 'users/ann/goals')));
  await assertFails(saveWorkout(bob, 'ann', workout));
  await assertFails(deleteDoc(doc(bob, 'users/ann/workouts/w')));
});

it('only lets in verified people on the guest list', async () => {
  await assertFails(saveWorkout(as('eve', 'eve@example.com'), 'eve', workout));
  await assertFails(saveWorkout(as('fake', 'ann@example.com', false), 'fake', workout));
  await assertFails(saveWorkout(env.unauthenticatedContext().firestore() as unknown as Firestore, 'x', workout));
});

it('shows people only their own guest entry and never lets them change it', async () => {
  const eve = as('eve', 'eve@example.com');
  expect((await assertSucceeds(getDoc(doc(eve, 'guests/eve@example.com')))).exists()).toBe(false);
  await assertFails(getDoc(doc(eve, 'guests/ann@example.com')));
  await assertFails(getDocs(collection(eve, 'guests')));
  await assertFails(setDoc(doc(eve, 'guests/eve@example.com'), {}));
});

it('creates a profile at the first sign-in and keeps it afterwards', async () => {
  const ann = as('ann', 'ann@example.com');
  expect(await isGuest(ann, 'Ann@Example.com')).toBe(true);
  expect(await isGuest(as('eve', 'eve@example.com'), 'eve@example.com')).toBe(false);
  const first = await loadProfile(ann, 'ann', 'Ann');
  expect(first).toMatchObject({ name: 'Ann', unit: 'kg', setupDone: false });
  expect(await loadProfile(ann, 'ann', 'Other name')).toEqual(first);
  await assertFails(loadProfile(as('eve', 'eve@example.com'), 'eve', 'Eve'));
});

it('checks every kind of data', async () => {
  const ann = as('ann', 'ann@example.com');
  const save = (path: string, data: object) => setDoc(doc(ann, `users/ann${path}`), data);
  const exercise = { id: 'c', name: 'Sled', group: 'Legs', load: 'total', main: ['Quads'], helpers: [] };

  const profile: Profile = { name: 'Ann', unit: 'kg', createdAt: 1, setupDone: false, showRpe: true };
  const goal: Goal = {
    id: 'g', type: 'reps', exerciseId: 'pull-up', createdAt: 1, startDate: '2026-12-27', endDate: '2027-03-21', start: 12, target: 30,
  };
  const { endDate, ...noEnd } = goal;

  await assertSucceeds(save('', profile));
  await assertSucceeds(save('', {
    ...profile, setupDone: true, muscleTargets: { Chest: 12 }, weeklyKmTarget: 20, hiddenExercises: ['dip'],
  }));
  await assertSucceeds(save('/goals/g', goal));
  await assertSucceeds(save('/goals/g', { ...goal, finishedDate: '2027-02-01' }));
  await assertSucceeds(save('/goals/g', { ...noEnd, type: 'weekly-km', target: 20 }));
  await assertSucceeds(save('/plans/p', { id: 'p', name: 'Legs', items: [{ exerciseId: 'squat', sets: [] }] }));
  await assertSucceeds(save('/exercises/c', exercise));
  await assertSucceeds(save('/exercises/c', { ...exercise, archived: true }));
  await assertSucceeds(save('/weights/2026-12-27', { kg: 64.3 }));

  await assertFails(save('', { ...profile, unit: 'stone' }));
  await assertFails(save('/goals/g', noEnd));
  await assertFails(save('/goals/g', { ...goal, endDate: '2026-01-01' }));
  await assertFails(save('/goals/g', { ...goal, type: 'weight' }));
  await assertFails(save('/goals/g', { ...goal, type: 'weekly-km' }));
  await assertFails(save('/workouts/w', { ...workout, note: 'x'.repeat(501) }));
  await assertFails(save('/exercises/c', { ...exercise, main: [] }));
  await assertFails(save('/weights/today', { kg: 64.3 }));
  await assertFails(save('/weights/2026-12-27', { kg: 4 }));
  await assertFails(save('/workouts/w', { ...workout, hardness: 11 }));
  await assertFails(save('/workouts/other', workout));
  await assertFails(save('/workouts/w', { ...workout, extra: true }));
});

it('accepts workouts and plans converted from the old app', async () => {
  const { workouts, plans } = convertOldData({
    exercises: [{ id: '1', name: 'Bench Press', muscleGroup: 'Chest' }],
    templates: [{ id: 't', name: 'Push', exerciseIds: ['1'] }],
    sessions: [{
      id: 'o', name: 'Push', timestamp: Date.UTC(2026, 2, 5), sleepHours: 7, readiness: 6, prePainLevel: 0,
      sets: [{ id: 's', exerciseId: '1', type: 'strength', weight: 60, reps: 8, rpe: 8, setType: 'Work' }],
    }],
  });
  const ann = as('ann', 'ann@example.com');
  await assertSucceeds(saveWorkout(ann, 'ann', workouts[0]));
  await assertSucceeds(setDoc(doc(ann, 'users/ann/plans/t'), plans[0]));
});

it('imports many workouts, can be repeated, and never overwrites later changes', async () => {
  const ann = as('ann', 'ann@example.com');
  const workouts = Array.from({ length: 120 }, (_, i): Workout => ({ ...workout, id: `old-${i}` }));
  const data = { workouts, plans: [], exercises: [] };
  await saveWorkout(ann, 'ann', { ...workout, id: 'old-0', name: 'Edited' });

  const progress: number[] = [];
  expect(await importData(ann, 'ann', data, n => progress.push(n))).toEqual({ added: 119, alreadyThere: 1, missing: 0 });
  expect(progress).toEqual([1, 51, 101, 120]);
  expect(await importData(ann, 'ann', data)).toEqual({ added: 0, alreadyThere: 120, missing: 0 });

  const saved = await getDocs(collection(ann, 'users/ann/workouts'));
  expect(saved.size).toBe(120);
  expect(saved.docs.find(d => d.id === 'old-0')!.data().name).toBe('Edited');
});

it('saves plans, own exercises and settings, each only for their owner', async () => {
  const ann = as('ann', 'ann@example.com');
  const bob = as('bob', 'bob@example.com');
  const plan: Plan = { id: 'p', name: 'Legs', items: [{ exerciseId: 'squat', sets: [] }, { exerciseId: 'running', sets: [{ setType: 'Work', distanceKm: 5 }] }] };
  const exercise: CustomExercise = { id: 'e', name: 'Sled push', group: 'Legs', load: 'total', main: ['Quads'], helpers: [], archived: true };

  await loadProfile(ann, 'ann', 'Ann');
  await assertSucceeds(savePlan(ann, 'ann', plan));
  await assertSucceeds(saveExercise(ann, 'ann', exercise));
  await assertSucceeds(updateProfile(ann, 'ann', { hiddenExercises: ['dip'] }));
  expect(await first<Plan[]>((ok, no) => watchPlans(ann, 'ann', ok, no))).toEqual([plan]);
  expect(await first<CustomExercise[]>((ok, no) => watchExercises(ann, 'ann', ok, no))).toEqual([exercise]);
  expect(await first<Profile>((ok, no) => watchProfile(ann, 'ann', ok, no))).toMatchObject({ name: 'Ann', hiddenExercises: ['dip'] });

  await assertFails(savePlan(bob, 'ann', plan));
  await assertFails(deletePlan(bob, 'ann', 'p'));
  await assertFails(saveExercise(bob, 'ann', exercise));
  await assertFails(updateProfile(bob, 'ann', { hiddenExercises: [] }));
  await assertSucceeds(deletePlan(ann, 'ann', 'p'));
});

it('saves, changes and deletes goals, the oldest first', async () => {
  const ann = as('ann', 'ann@example.com');
  const source = { workouts: [], weights: [], catalog: buildCatalog() };
  const make = (change: Partial<GoalForm>) => finishGoal({ ...changeMeasure(BLANK_GOAL, change, source), start: '40', target: '30', endDate: '2027-03-21', ...change }, [], '2026-12-27').goal!;
  const forms: Partial<GoalForm>[] = [{ type: 'reps', start: '0' }, { type: 'weight', start: '20' }, { type: 'body-weight' }, { type: 'weekly-km' }, { type: 'run-time' }];
  const goals = forms.map((f, i) => ({ ...make(f), createdAt: i }));
  for (const goal of [...goals].reverse()) await assertSucceeds(saveGoal(ann, 'ann', goal));
  const saved = () => first<Goal[]>((ok, no) => watchGoals(ann, 'ann', ok, no));
  expect(await saved()).toEqual(goals);
  await assertSucceeds(saveGoal(ann, 'ann', { ...goals[0], finishedDate: '2026-12-27' }));
  await assertSucceeds(deleteGoal(ann, 'ann', goals[1].id));
  expect((await saved()).map(g => [g.type, !!g.finishedDate])).toEqual([['reps', true], ['body-weight', false], ['weekly-km', false], ['run-time', false]]);
  await assertFails(saveGoal(as('bob', 'bob@example.com'), 'ann', goals[0]));
});

it('deletes everything of one person and nothing of another', async () => {
  const people = { ann: as('ann', 'ann@example.com'), bob: as('bob', 'bob@example.com') };
  const names = ['workouts', 'plans', 'exercises', 'goals', 'weights'];
  for (const [uid, db] of Object.entries(people)) {
    await loadProfile(db, uid, uid);
    for (let i = 0; i < 60; i++) await saveWorkout(db, uid, { ...workout, id: `w${i}` });
    await savePlan(db, uid, { id: 'p', name: 'Legs', items: [] });
    await saveExercise(db, uid, { id: 'c', name: 'Sled', group: 'Legs', load: 'total', main: ['Quads'], helpers: [] });
    await saveGoal(db, uid, { id: 'g', type: 'weekly-km', createdAt: 1, startDate: '2026-12-27', start: 0, target: 20 });
    await saveWeight(db, uid, { day: '2026-12-27', kg: 68 });
  }
  const counts = (uid: 'ann' | 'bob') => Promise.all(names.map(async n => (await getDocs(collection(people[uid], `users/${uid}/${n}`))).size));
  await assertFails(deleteAllData(people.bob, 'ann'));
  await deleteAllData(people.ann, 'ann');
  expect(await counts('ann')).toEqual([0, 0, 0, 0, 0]);
  expect(await counts('bob')).toEqual([60, 1, 1, 1, 1]);
  expect((await getDoc(doc(people.ann, 'users/ann'))).exists()).toBe(false);
  expect((await getDoc(doc(people.bob, 'users/bob'))).exists()).toBe(true);
});

it('keeps one weight per day and can move it to another day', async () => {
  const ann = as('ann', 'ann@example.com');
  await assertSucceeds(saveWeight(ann, 'ann', { day: '2026-12-26', kg: 68 }));
  await assertSucceeds(saveWeight(ann, 'ann', { day: '2026-12-26', kg: 68.5 }));
  await assertSucceeds(saveWeight(ann, 'ann', { day: '2026-12-20', kg: 69 }));
  await assertSucceeds(saveWeight(ann, 'ann', { day: '2026-12-21', kg: 69 }, '2026-12-20'));
  const days = () => first<{ day: string; kg: number }[]>((ok, no) => watchWeights(ann, 'ann', ok, no));
  expect(await days()).toEqual([{ day: '2026-12-21', kg: 69 }, { day: '2026-12-26', kg: 68.5 }]);
  await assertSucceeds(deleteWeight(ann, 'ann', '2026-12-21'));
  expect(await days()).toEqual([{ day: '2026-12-26', kg: 68.5 }]);
  await assertFails(saveWeight(ann, 'ann', { day: '2026-12-26', kg: 500 }));
  await assertFails(saveWeight(as('bob', 'bob@example.com'), 'ann', { day: '2026-12-26', kg: 70 }));
});
