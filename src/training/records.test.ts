import { describe, expect, it } from 'vitest';
import { describeSets, formatPace, isChanged } from '../log/format';
import { buildCatalog, recentExercises, searchExercises } from './catalog';
import { newRecords } from './records';
import { LoggedSet, Workout } from './workout';

const catalog = buildCatalog();
let id = 0;
const make = (date: string, exerciseId: string, sets: Partial<LoggedSet>[], createdAt = 1): Workout => ({
  id: `w${++id}`, name: 'W', date, createdAt, sets: sets.map(s => ({ id: `s${++id}`, exerciseId, setType: 'Work', ...s })),
});
const records = (now: Workout, ...past: Workout[]) => newRecords(now, [now, ...past], catalog.loadOf);

describe('new records', () => {
  const before = make('2026-12-01', 'squat', [{ weight: 60, reps: 8, rpe: 9 }, { weight: 70, reps: 5, rpe: 9 }]);

  it('finds the heaviest weight, more reps at a weight, or a better estimate', () => {
    expect(records(make('2026-12-08', 'squat', [{ weight: 75, reps: 1 }]), before)).toMatchObject([{ kind: 'weight', now: 75, before: 70 }]);
    expect(records(make('2026-12-08', 'squat', [{ weight: 60, reps: 9 }, { weight: 70, reps: 6 }]), before))
      .toMatchObject([{ kind: 'reps-at-weight', weight: 70, now: 6, before: 5 }]);
    // 70 × (1 + 6/30) = 84 before, 70 × (1 + 7/30) = 86.3 now.
    expect(records(make('2026-12-08', 'squat', [{ weight: 70, reps: 5, rpe: 8 }]), before))
      .toMatchObject([{ kind: 'estimated-max', now: 86.3, before: 84 }]);
  });

  it('is not impressed by less, by warm-ups, by the first time or by later trainings', () => {
    expect(records(make('2026-12-08', 'squat', [{ weight: 60, reps: 8, rpe: 9 }]), before)).toEqual([]);
    expect(records(make('2026-12-08', 'squat', [{ weight: 65, reps: 8 }]), before)).toEqual([]);
    expect(records(make('2026-12-08', 'squat', [{ weight: 90, reps: 1, setType: 'Warm-up' }]), before)).toEqual([]);
    expect(records(make('2026-12-08', 'deadlift', [{ weight: 90, reps: 1 }]), before)).toEqual([]);
    expect(records(make('2026-11-01', 'squat', [{ weight: 90, reps: 1 }]), before)).toEqual([]);
  });

  it('keeps reps and added weight apart, and skips assisted sets', () => {
    const pullUps = make('2026-12-01', 'pull-up', [{ weight: 0, reps: 9 }, { weight: 5, reps: 12 }]);
    expect(records(make('2026-12-08', 'pull-up', [{ weight: 0, reps: 10 }]), pullUps)).toMatchObject([{ kind: 'reps', now: 10, before: 9 }]);
    expect(records(make('2026-12-08', 'pull-up', [{ weight: 5, reps: 13 }]), pullUps)).toEqual([]);
    expect(records(make('2026-12-08', 'pull-up', [{ weight: 7.5, reps: 3 }]), pullUps)).toMatchObject([{ kind: 'added-weight', now: 7.5, before: 5 }]);
    const assisted = make('2026-12-01', 'assisted-pull-up', [{ weight: 20, reps: 8 }]);
    expect(records(make('2026-12-08', 'assisted-pull-up', [{ weight: 30, reps: 12 }]), assisted)).toEqual([]);
  });
});

describe('exercise search', () => {
  const find = (text: string) => searchExercises(catalog.visible, text, 'All').map(e => e.name);
  it('ignores spelling details and knows other names', () => {
    expect(find('pullups')).toContain('Pull-up');
    expect(find('PULL up')).toContain('Pull-up');
    expect(find('ohp')).toEqual(['Overhead Press']);
    expect(find('zercher')).toEqual([]);
    expect(searchExercises(catalog.visible, 'row', 'Shoulders').map(e => e.name)).toEqual(['Upright Row']);
  });
  it('hides exercises from the list but keeps their names', () => {
    const hidden = buildCatalog([{ id: 'c', name: 'Sled', group: 'Legs', load: 'total', main: ['Quads'], helpers: [], archived: true }], ['dip']);
    expect(hidden.visible.some(e => e.id === 'dip' || e.id === 'c')).toBe(false);
    expect([hidden.nameOf('dip'), hidden.nameOf('c'), hidden.nameOf('gone')]).toEqual(['Dip', 'Sled', 'Deleted exercise']);
  });
  it('puts exercises of the newest workout first', () => {
    expect(recentExercises([make('2026-12-08', 'squat', [{}, {}]), make('2026-12-01', 'dip', [{}])], 5)).toEqual(['squat', 'dip']);
  });
});

it('describes sets in one line', () => {
  const sets = (...rows: [number, number, LoggedSet['setType']?][]) => rows.map(([weight, reps, setType = 'Work']) => ({ id: '', exerciseId: '', weight, reps, setType }));
  expect(describeSets('total', sets([40, 8, 'Warm-up'], [60, 8], [60, 8]), 'kg')).toBe('2 × 8 × 60 kg + 1 warm-up');
  expect(describeSets('added', sets([0, 9], [0, 8]), 'kg')).toBe('9, 8 reps');
  expect(describeSets('added', sets([5, 6], [0, 8]), 'kg')).toBe('6 × +5 kg, 8');
  expect(describeSets('assisted', sets([20, 8]), 'kg')).toBe('1 × 8 × 20 kg help');
  expect(describeSets('time', sets([0, 60]), 'kg')).toBe('1 × 60 sec');
  expect(describeSets('run', [{ id: '', exerciseId: '', distanceKm: 6, minutes: 36 }], 'kg')).toBe('6 km in 36 min');
  expect(describeSets('total', [], 'kg')).toBe('No sets');
  expect(formatPace(25, 5)).toBe('5:00');
  expect([isChanged('60,0', 60), isChanged('62.5', 60), isChanged('', 60), isChanged('5', undefined)]).toEqual([false, true, false, false]);
});
