/*
 * The new screens with made-up workouts, kept in memory only. Nothing here connects to a database.
 * Run `npm run preview:screens` and open http://localhost:3000. Add ?new for a first-time user, ?fail for a failing save.
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './preview.css';
import { dayBefore, dayOf } from '../src/log/format';
import { LogScreen } from '../src/log/LogScreen';
import { LoggedSet, Plan, Workout } from '../src/training/workout';

const options = new URLSearchParams(location.search);

const day = (ago: number) => Array.from({ length: ago }).reduce<string>(d => dayBefore(d), dayOf(new Date()));

/** [exercise, sets as [weight or km, reps or minutes, RPE, type]] */
type Row = [number, number, number?, LoggedSet['setType']?];
const workout = (name: string, ago: number, exercises: [string, Row[]][]): Workout => ({
  id: `sample-${ago}`, name, date: day(ago), createdAt: 1000 - ago, durationMin: 60, hardness: 7,
  sets: exercises.flatMap(([exerciseId, rows], e) => rows.map(([a, b, rpe, setType = 'Work'], s): LoggedSet => ({
    id: `${ago}-${e}-${s}`, exerciseId, setType, ...(rpe && { rpe }),
    ...(exerciseId === 'running' ? { distanceKm: a, minutes: b, runType: 'Easy' }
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

function Preview() {
  const isNew = options.has('new');
  const [workouts, setWorkouts] = useState(isNew ? [] : SAMPLES);
  return (
    <LogScreen uid="preview" workouts={workouts} plans={isNew ? [] : PLANS} showRpe={!options.has('norpe')}
      onSave={async w => {
        await new Promise(resolve => setTimeout(resolve, 500));
        if (options.has('fail')) throw new Error('Preview of a failing save');
        setWorkouts(old => [...old.filter(x => x.id !== w.id), w]);
      }} />
  );
}

createRoot(document.getElementById('root')!).render(<Preview />);
