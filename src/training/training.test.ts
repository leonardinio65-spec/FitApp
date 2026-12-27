import { describe, expect, it } from 'vitest';
import { Exercise, WorkoutSet } from '../types';
import { estimateOneRepMax, setsPerMuscle, workVolume } from './calculations';
import { convertOldData } from './convertOldData';
import { EXERCISE_LIBRARY, findLibraryExercise, getLibraryExercise, normaliseName } from './exerciseLibrary';

describe('exercise library', () => {
  it('has unique ids and no name that points to two exercises', () => {
    expect(new Set(EXERCISE_LIBRARY.map(e => e.id)).size).toBe(EXERCISE_LIBRARY.length);
    const owner = new Map<string, string>();
    for (const e of EXERCISE_LIBRARY) {
      for (const name of [e.name, ...e.aliases]) {
        const key = normaliseName(name);
        expect(owner.get(key) ?? e.id, name).toBe(e.id);
        owner.set(key, e.id);
      }
    }
  });

  it('gives every exercise except running a main muscle, never also listed as helper', () => {
    for (const e of EXERCISE_LIBRARY) {
      if (e.load !== 'run') expect(e.main.length, e.name).toBeGreaterThan(0);
      expect(e.main.filter(m => e.helpers.includes(m)), e.name).toEqual([]);
    }
  });

  it('recognises the exercises the old app started with, and spelling variants', () => {
    const cases: Record<string, string> = {
      'Bench Press': 'bench-press', Squat: 'squat', Deadlift: 'deadlift', 'Overhead Press': 'overhead-press',
      'Pull-ups': 'pull-up', 'Barbell Row': 'barbell-row', Running: 'running',
      pullups: 'pull-up', 'Pull Up': 'pull-up', 'CHIN UPS': 'chin-up', 'push ups': 'push-up', Dips: 'dip',
      'Lateral Raises': 'lateral-raise', Lunges: 'lunge', 'Leg press': 'leg-press',
    };
    for (const [name, id] of Object.entries(cases)) expect(findLibraryExercise(name)?.id, name).toBe(id);
  });

  it('does not guess', () => {
    expect(findLibraryExercise('Press')).toBeUndefined();
    expect(findLibraryExercise('Archer Pull-up')).toBeUndefined();
  });
});

describe('estimated one-rep max', () => {
  const set = (weight: number, reps: number, rpe?: number, setType: WorkoutSet['setType'] = 'Work') =>
    ({ weight, reps, rpe, setType: setType! });

  it('matches hand calculations', () => {
    expect(estimateOneRepMax(set(60, 5, 7), 'total')).toBeCloseTo(76); // 60 × (1 + 8/30)
    expect(estimateOneRepMax(set(60, 5, 10), 'total')).toBeCloseTo(70); // 60 × (1 + 5/30)
    expect(estimateOneRepMax(set(100, 1, 10), 'total')).toBe(100);
    expect(estimateOneRepMax(set(90, 5, undefined, 'Failure'), 'total')).toBeCloseTo(105);
  });

  it('gives no number when it would be unreliable', () => {
    expect(estimateOneRepMax(set(60, 10, 10), 'total')).toBeCloseTo(80);
    expect(estimateOneRepMax(set(60, 10, 9), 'total')).toBeNull();
    expect(estimateOneRepMax(set(60, 5), 'total')).toBeNull();
    expect(estimateOneRepMax(set(60, 5, 8, 'Warm-up'), 'total')).toBeNull();
    expect(estimateOneRepMax(set(20, 5, 9), 'added')).toBeNull();
  });
});

it('counts volume and muscles from work sets only', () => {
  const sets = [
    { setType: 'Warm-up' as const, weight: 40, reps: 10 },
    { setType: 'Work' as const, weight: 80, reps: 5 },
    { setType: 'Failure' as const, weight: 80, reps: 4 },
  ];
  expect(workVolume(sets, 'total')).toBe(720);
  expect(workVolume(sets, 'added')).toBeNull();
  expect(setsPerMuscle([
    { exercise: getLibraryExercise('bench-press')!, sets },
    { exercise: getLibraryExercise('dip')!, sets },
  ])).toEqual({ Chest: 4, 'Front delts': 2, Triceps: 3 });
});

describe('converting old data', () => {
  const strength = (id: string, exerciseId: string, weight: number, reps: number): WorkoutSet =>
    ({ id, exerciseId, type: 'strength', weight, reps, rpe: 8, setType: 'Work', estimated1RM: 1, volume: 1 });
  const session = (id: string, sets: WorkoutSet[] | string) => ({
    id, name: 'Push', timestamp: new Date('2026-03-05').getTime(), templateId: '', sleepHours: 7, readiness: 6,
    prePainLevel: 1, postPainLevel: 2, subjectiveFatigue: 5, sets: typeof sets === 'string' ? sets : JSON.stringify(sets),
  });
  const old = {
    exercises: [
      { id: '1', name: 'Bench Press', muscleGroup: 'Chest' },
      { id: '5', name: 'Pull-ups', muscleGroup: 'Back' },
      { id: '7', name: 'Running', muscleGroup: 'Cardio' },
      { id: 'c1', name: 'Archer Pull-up', muscleGroup: 'Back' },
      { id: 'd1', name: 'Hammer Curl', muscleGroup: 'Arms' },
    ] as Exercise[],
    templates: [{ id: 't', name: 'Mix', exerciseIds: ['1', 'c1'] }],
    sessions: [
      session('a', [
        strength('s1', '1', 60, 8), strength('s2', '1', 70, 5), strength('s3', '1', 60, 8), strength('s4', '1', 70, 5),
        strength('s5', '1', 70, 0), strength('s6', '5', 10, 6), strength('s7', 'c1', 0, 4), strength('s8', 'gone', 20, 9),
        strength('s9', 'd1', 12, 10),
      ]),
      session('b', [{ id: 'r', exerciseId: '7', type: 'cardio', distance: 5, time: 25, pace: 5, elevation: 30, runType: 'Zone 2' }]),
      session('c', 'broken'),
    ],
  };

  it('keeps every real set and reports what needs a look', () => {
    const before = structuredClone(old);
    const { workouts, plans, customExercises, report } = convertOldData(old);
    expect(old).toEqual(before);

    expect(workouts.map(w => w.id)).toEqual(['a', 'b']);
    expect(workouts[0]).toMatchObject({ date: '2026-03-05', old: { sleepHours: 7, readiness: 6, fatigue: 5 } });
    expect(workouts[0].sets).toHaveLength(8);
    expect(workouts[0].sets[4]).toEqual({ id: 's6', exerciseId: 'pull-up', setType: 'Work', weight: 10, reps: 6, rpe: 8 });
    expect(workouts[1].sets[0]).toEqual({ id: 'r', exerciseId: 'running', distanceKm: 5, minutes: 25, elevationM: 30, runType: 'Easy' });
    expect(plans[0]).toEqual({ id: 't', name: 'Mix', items: [{ exerciseId: 'bench-press', sets: [] }, { exerciseId: 'c1', sets: [] }] });
    expect(customExercises.map(e => e.name)).toEqual(['Archer Pull-up']);
    expect(report).toEqual({
      workouts: 2, setsBefore: 10, setsAfter: 9, zeroRepSetsRemoved: 1,
      possibleDoubles: [{ workoutId: 'a', date: '2026-03-05', exerciseId: 'bench-press', exercise: 'Bench Press', sets: 4 }],
      checkDumbbellWeights: ['Hammer Curl'], deletedExerciseIds: ['gone'], unreadableWorkoutIds: ['c'],
    });
  });

  it('moves old run types to the new ones', () => {
    const runs = (['Zone 2', 'Recovery', 'Fast Run', 'Interval', undefined] as const).map((runType, i): WorkoutSet =>
      ({ id: `r${i}`, exerciseId: '7', type: 'cardio', distance: 5, time: 25, runType }));
    const { workouts } = convertOldData({ ...old, sessions: [session('r', runs)] });
    expect(workouts[0].sets.map(s => s.runType)).toEqual(['Easy', 'Easy', 'Tempo', 'Interval', undefined]);
  });

  it('does not flag normal equal sets as doubles', () => {
    const equal = [1, 2, 3, 4].map(n => strength(`s${n}`, '1', 60, 8));
    expect(convertOldData({ ...old, sessions: [session('x', equal)] }).report.possibleDoubles).toEqual([]);
  });
});
