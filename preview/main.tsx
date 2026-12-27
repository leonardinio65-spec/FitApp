/*
 * The new screens with made-up workouts, kept in memory only. Nothing here connects to a database.
 * Run `npm run preview:screens` and open http://localhost:3000. Add ?nogoals to start without goals, ?new for a first-time user, ?setup for the first setup, ?lb for pounds, ?fail for a failing save.
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './preview.css';
import { dayBefore, dayOf } from '../src/log/format';
import { SetupScreen } from '../src/account/SetupScreen';
import { MainScreen } from '../src/app/MainScreen';
import { AppActions, AppData } from '../src/app/types';
import { needsSetup } from '../src/training/setup';
import { byNewest, Goal, LoggedSet, Plan, RunType, Workout } from '../src/training/workout';

const options = new URLSearchParams(location.search);

const day = (ago: number) => Array.from({ length: ago }).reduce<string>(d => dayBefore(d), dayOf(new Date()));

/** [exercise, sets as [weight or km, reps or minutes, RPE, type]] */
type Row = [number, number, number?, LoggedSet['setType']?];
const workout = (name: string, ago: number, exercises: [string, Row[]][], runType: RunType = 'Easy'): Workout => ({
  id: `sample-${ago}`, name, date: day(ago), createdAt: 1000 - ago,
  // One workout has no hardness, to show how the training load leaves it out.
  ...(name.endsWith('run') ? { durationMin: Math.round(exercises[0][1][0][1]), hardness: runType === 'Long' ? 6 : 4 } : { durationMin: 50 + (ago % 3) * 10, ...(ago !== 46 && { hardness: 6 + (ago % 4) }) }),
  sets: exercises.flatMap(([exerciseId, rows], e) => rows.map(([a, b, rpe, setType = 'Work'], s): LoggedSet => ({
    id: `${ago}-${e}-${s}`, exerciseId, setType, ...(rpe && { rpe }),
    ...(exerciseId === 'running' ? { distanceKm: a, minutes: b, runType }
      : exerciseId === 'plank' ? { weight: a, seconds: b } : { weight: a, reps: b }),
  }))),
});

const SAMPLES = [
  workout('Pull day', 4, [
    ['pull-up', [[0, 5, undefined, 'Warm-up'], [0, 9, 8], [0, 8, 9], [0, 7, 9]]],
    ['lat-pulldown', [[45, 10, 7], [45, 10, 8], [45, 10, 8]]],
    ['dumbbell-row', [[18, 10, 8], [18, 10, 8], [18, 9, 9]]],
    ['barbell-curl', [[20, 10, 8], [20, 8, 9]]],
  ]),
  workout('Leg day', 6, [
    ['squat', [[40, 8, undefined, 'Warm-up'], [60, 8, 8], [60, 8, 8], [60, 8, 9]]],
    ['romanian-deadlift', [[55, 10, 8], [55, 10, 8]]],
    ['plank', [[0, 60, 8], [0, 50, 9]]],
  ]),
  workout('Easy run', 7, [['running', [[6, 36, 5]]]]),
  workout('Push day', 8, [
    ['bench-press', [[20, 10, undefined, 'Warm-up'], [42.5, 8, 8], [42.5, 8, 8], [42.5, 7, 9]]],
    ['overhead-press', [[27.5, 8, 8], [27.5, 7, 9]]],
    ['lateral-raise', [[7, 12, 8], [7, 12, 9]]],
  ]),
];

const plan = (id: string, name: string, exercises: string[]): Plan => ({ id, name, items: exercises.map(exerciseId => ({ exerciseId, sets: [] })) });
const PLANS = [
  plan('pull', 'Pull day', ['pull-up', 'lat-pulldown', 'dumbbell-row', 'barbell-curl']),
  plan('push', 'Push day', ['bench-press', 'overhead-press', 'lateral-raise']),
  plan('legs', 'Leg day', ['squat', 'romanian-deadlift', 'plank']),
];

/** Weeks of training with slowly rising numbers, so charts and records have something to show. */
const EARLIER = Array.from({ length: 9 }, (_, i) => i + 1).flatMap(w => [
  workout('Pull day', 4 + 7 * w, [
    ['pull-up', [[0, 5, undefined, 'Warm-up'], [0, 9 - Math.floor(w / 2), 8], [0, 7 - Math.floor(w / 3), 9], ...(w % 3 === 0 ? [[12.5 - 2.5 * (w / 3), 4, 9] as Row] : [])]],
    ['lat-pulldown', [[45 - 2.5 * Math.floor(w / 2), 10, 8], [45 - 2.5 * Math.floor(w / 2), 10, 8]]],
  ]),
  workout('Leg day', 6 + 7 * w, [
    ['squat', [[40, 8, undefined, 'Warm-up'], [60 - 2.5 * Math.floor(w / 2), 8, 8], [60 - 2.5 * Math.floor(w / 2), 8, 9]]],
    ['plank', [[0, 55 - 5 * Math.floor(w / 3), 8]]],
  ]),
  workout('Easy run', 7 + 7 * w, [['running', [[6 - Math.floor(w / 4), 37 - Math.floor(w / 4) * 6 + w / 4, 5]]]]),
  workout('Long run', 2 + 7 * w, [['running', [[w === 1 ? 12 : 10.5 - w / 2, w === 1 ? 77 : 67 - 3 * w, 6]]]], 'Long'),
]);

/** Three months of weights with some missed days. */
const WEIGHTS = Array.from({ length: 88 }, (_, i) => 88 - i)
  .filter(ago => ago % 9 !== 4 && ago % 13 !== 6 && (ago <= 38 || ago >= 43))
  .map(ago => ({ day: day(ago), kg: Math.round((68.1 + ago * 0.027 + 0.45 * Math.sin(ago * 2.4)) * 10) / 10 }));

const inDays = (count: number) => dayOf(new Date(Date.now() + count * 86_400_000));
const GOALS: Goal[] = [
  { id: 'pull', createdAt: 1, type: 'reps', exerciseId: 'pull-up', startDate: day(60), start: 4, target: 14, endDate: inDays(60) },
  { id: 'body', createdAt: 2, type: 'body-weight', startDate: day(50), start: 69.6, target: 66, endDate: inDays(63) },
  { id: 'squat', createdAt: 3, type: 'weight', exerciseId: 'squat', reps: 5, startDate: day(60), start: 50, target: 80, endDate: inDays(30) },
  { id: 'week', createdAt: 4, type: 'weekly-km', startDate: day(60), start: 0, target: 12 },
  { id: 'five', createdAt: 5, type: 'run-time', distanceKm: 5, startDate: day(60), start: 33, target: 31.25, endDate: inDays(20) },
  { id: 'bench', createdAt: 6, type: 'weight', exerciseId: 'bench-press', reps: 5, startDate: day(20), start: 40, target: 55, endDate: inDays(80) },
];

function Preview() {
  const isNew = options.has('new') || options.has('setup');
  const [data, setData] = useState<AppData>({
    workouts: isNew ? [] : [...SAMPLES, ...EARLIER].sort(byNewest),
    plans: isNew ? [] : PLANS,
    exercises: [],
    weights: isNew ? [] : WEIGHTS,
    goals: isNew || options.has('nogoals') ? [] : GOALS,
    profile: { name: 'Sam', unit: options.has('lb') ? 'lb' : 'kg', createdAt: 0, setupDone: !options.has('setup'), showRpe: !options.has('norpe'), ...(options.has('targets') && { muscleTargets: { Chest: 6, Lats: 6, Quads: 3 }, weeklyKmTarget: 20 }) },
  });
  const [actions] = useState((): AppActions => {
    const change = async (next: (old: AppData) => Partial<AppData>) => {
      await new Promise(resolve => setTimeout(resolve, 400));
      if (options.has('fail')) throw new Error('Preview of a failing save');
      setData(old => ({ ...old, ...next(old) }));
    };
    const put = <T extends { id: string }>(list: T[], item: T) => [...list.filter(x => x.id !== item.id), item];
    return {
      saveWorkout: w => change(d => ({ workouts: put(d.workouts, w).sort(byNewest) })),
      deleteWorkout: id => change(d => ({ workouts: d.workouts.filter(w => w.id !== id) })),
      savePlan: p => change(d => ({ plans: put(d.plans, p).sort((a, b) => a.name.localeCompare(b.name)) })),
      deletePlan: id => change(d => ({ plans: d.plans.filter(p => p.id !== id) })),
      saveExercise: e => change(d => ({ exercises: put(d.exercises, e) })),
      saveWeight: (w, from) => change(d => ({
        weights: [...d.weights.filter(x => x.day !== w.day && x.day !== from), w].sort((a, b) => a.day.localeCompare(b.day)),
      })),
      deleteWeight: gone => change(d => ({ weights: d.weights.filter(w => w.day !== gone) })),
      saveGoal: g => change(d => ({ goals: put(d.goals, g).sort((a, b) => a.createdAt - b.createdAt) })),
      deleteGoal: id => change(d => ({ goals: d.goals.filter(g => g.id !== id) })),
      importData: async (imported, onProgress) => {
        for (let done = 0; done < imported.workouts.length; done += 7) {
          onProgress(done);
          await new Promise(resolve => setTimeout(resolve, 200));
          if (options.has('fail') && done >= 14) throw new Error('Preview of a stopped import');
        }
        const add = <T extends { id: string }>(old: T[], more: T[]) => [...old, ...more.filter(x => !old.some(o => o.id === x.id))];
        setData(d => ({ ...d, workouts: add(d.workouts, imported.workouts).sort(byNewest), plans: add(d.plans, imported.plans), exercises: add(d.exercises, imported.exercises) }));
        return { added: imported.workouts.length, alreadyThere: 0, missing: 0 };
      },
      updateProfile: p => change(d => ({ profile: { ...d.profile, ...p } })),
    };
  });
  const account = {
    email: 'sam@example.com', logOut: () => location.reload(),
    deleteAccount: async () => { await new Promise(resolve => setTimeout(resolve, 400)); if (options.has('fail')) throw new Error('Preview'); location.reload(); return true; },
  };
  return needsSetup(data.profile, data.workouts) ? <SetupScreen uid="preview" profile={data.profile} actions={actions} onLogOut={account.logOut} />
    : <MainScreen uid="preview" data={data} actions={actions} account={account} />;
}

createRoot(document.getElementById('root')!).render(<Preview />);
