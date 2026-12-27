import { v4 as uuidv4 } from 'uuid';
import { RunType, SetType } from '../types';
import { LoadType } from './exerciseLibrary';
import { byNewest, LoggedSet, Plan, PlannedSet, withoutUndefined, Workout } from './workout';

/**
 * The workout while it is being typed in: one editable list, turned into a Workout once, by finishDraft.
 * Numbers stay as typed text, so half-typed values such as "62," are not lost.
 */
export interface Draft {
  /** Becomes the workout's id, so saving twice overwrites instead of creating a copy. */
  id: string;
  name: string;
  date: string;
  createdAt: number;
  planId?: string;
  exercises: DraftExercise[];
  durationMin: string;
  hardness: number | null;
  old?: Workout['old'];
}

export interface DraftExercise {
  key: string;
  exerciseId: string;
  sets: DraftSet[];
}

export const NUMBER_FIELDS = ['weight', 'reps', 'rpe', 'seconds', 'distanceKm', 'minutes', 'calories', 'elevationM'] as const;
export type NumberField = (typeof NUMBER_FIELDS)[number];

export interface DraftSet extends Record<NumberField, string> {
  id: string;
  setType: SetType;
  runType?: RunType;
}

// ---------- Starting ----------

const blankSet = (): DraftSet => ({
  id: uuidv4(), setType: 'Work',
  weight: '', reps: '', rpe: '', seconds: '', distanceKm: '', minutes: '', calories: '', elevationM: '',
});

const toText = (n?: number) => (n === undefined ? '' : String(n));

/**
 * A suggestion for a new set. RPE, failure and run time are results of the day itself,
 * so they are never copied: an unchanged copy would record something that didn't happen.
 */
const suggestSet = (from: PlannedSet): DraftSet => ({
  ...blankSet(),
  setType: from.setType === 'Warm-up' ? 'Warm-up' : 'Work',
  weight: toText(from.weight),
  reps: toText(from.reps),
  seconds: toText(from.seconds),
  distanceKm: toText(from.distanceKm),
  runType: from.runType,
});

const newDraft = (name: string, date: string, exercises: DraftExercise[] = [], planId?: string): Draft => ({
  id: uuidv4(), name, date, createdAt: Date.now(), planId, exercises, durationMin: '', hardness: null,
});

const newExercise = (exerciseId: string, sets: DraftSet[]): DraftExercise => ({
  key: uuidv4(), exerciseId, sets: sets.length > 0 ? sets : [blankSet()],
});

/** Neighbouring sets of one exercise form a group, so the order of the training is kept. */
function groupSets(sets: LoggedSet[]) {
  const groups: { exerciseId: string; sets: LoggedSet[] }[] = [];
  for (const set of sets) {
    const last = groups.at(-1);
    if (last?.exerciseId === set.exerciseId) last.sets.push(set);
    else groups.push({ exerciseId: set.exerciseId, sets: [set] });
  }
  return groups;
}

/** The sets of the latest training with this exercise, on or before a date. */
export function lastSetsOf(workouts: Workout[], exerciseId: string, date: string): LoggedSet[] {
  const last = workouts
    .filter(w => w.date <= date && w.sets.some(s => s.exerciseId === exerciseId))
    .sort(byNewest)[0];
  return last?.sets.filter(s => s.exerciseId === exerciseId) ?? [];
}

export const startEmpty = (name: string, date: string) => newDraft(name, date);

/** Planned numbers win. A planned set without a weight takes it from last time. */
export function startFromPlan(plan: Plan, date: string, workouts: Workout[]): Draft {
  const exercises = plan.items.map(({ exerciseId, sets }) => {
    const last = lastSetsOf(workouts, exerciseId, date);
    if (sets.length === 0) return newExercise(exerciseId, last.map(suggestSet));
    const lastWork = last.filter(s => s.setType !== 'Warm-up');
    let workIndex = 0;
    return newExercise(exerciseId, sets.map(planned => {
      if (planned.setType === 'Warm-up') return suggestSet(planned);
      const before = lastWork[workIndex++] ?? lastWork.at(-1);
      return suggestSet({ ...planned, weight: planned.weight ?? before?.weight });
    }));
  });
  return newDraft(plan.name, date, exercises, plan.id);
}

export const repeatWorkout = (workout: Workout, date: string): Draft =>
  newDraft(workout.name, date, groupSets(workout.sets).map(g => newExercise(g.exerciseId, g.sets.map(suggestSet))), workout.planId);

/** Opens a saved workout exactly as it was. Saving replaces it. */
export const editWorkout = (workout: Workout): Draft => ({
  id: workout.id,
  name: workout.name,
  date: workout.date,
  createdAt: workout.createdAt,
  planId: workout.planId,
  exercises: groupSets(workout.sets).map(g => newExercise(g.exerciseId, g.sets.map(s => ({
    id: s.id,
    setType: s.setType ?? 'Work',
    runType: s.runType,
    ...(Object.fromEntries(NUMBER_FIELDS.map(f => [f, toText(s[f])])) as Record<NumberField, string>),
  })))),
  durationMin: toText(workout.durationMin),
  hardness: workout.hardness ?? null,
  old: workout.old,
});

// ---------- Editing ----------

const updateExercise = (draft: Draft, key: string, change: (e: DraftExercise) => DraftExercise): Draft => ({
  ...draft, exercises: draft.exercises.map(e => (e.key === key ? change(e) : e)),
});

const insertAt = <T>(list: T[], index: number, item: T) => [...list.slice(0, index), item, ...list.slice(index)];

export const addExercise = (draft: Draft, exerciseId: string, workouts: Workout[]): Draft => ({
  ...draft,
  exercises: [...draft.exercises, newExercise(exerciseId, lastSetsOf(workouts, exerciseId, draft.date).map(suggestSet))],
});

/** The new set starts with the previous set's numbers, because most sets repeat. */
export const addSet = (draft: Draft, key: string): Draft =>
  updateExercise(draft, key, e => {
    const previous = e.sets.at(-1);
    if (!previous) return { ...e, sets: [blankSet()] };
    const { setType, weight, reps, seconds, distanceKm, runType } = previous;
    const next = { ...blankSet(), weight, reps, seconds, distanceKm, runType };
    return { ...e, sets: [...e.sets, { ...next, setType: setType === 'Warm-up' ? 'Warm-up' : 'Work' }] };
  });

export const updateSet = (draft: Draft, key: string, setId: string, change: Partial<Omit<DraftSet, 'id'>>): Draft =>
  updateExercise(draft, key, e => ({ ...e, sets: e.sets.map(s => (s.id === setId ? { ...s, ...change } : s)) }));

export type Removed =
  | { kind: 'set'; key: string; index: number; set: DraftSet }
  | { kind: 'exercise'; index: number; exercise: DraftExercise };

export function removeSet(draft: Draft, key: string, setId: string): { draft: Draft; removed: Removed | null } {
  const sets = draft.exercises.find(e => e.key === key)?.sets ?? [];
  const index = sets.findIndex(s => s.id === setId);
  if (index < 0) return { draft, removed: null };
  return {
    draft: updateExercise(draft, key, e => ({ ...e, sets: e.sets.filter(s => s.id !== setId) })),
    removed: { kind: 'set', key, index, set: sets[index] },
  };
}

export function removeExercise(draft: Draft, key: string): { draft: Draft; removed: Removed | null } {
  const index = draft.exercises.findIndex(e => e.key === key);
  if (index < 0) return { draft, removed: null };
  return {
    draft: { ...draft, exercises: draft.exercises.filter(e => e.key !== key) },
    removed: { kind: 'exercise', index, exercise: draft.exercises[index] },
  };
}

/** Puts back only what was removed, so anything typed since then stays. */
export function undoRemove(draft: Draft, removed: Removed): Draft {
  if (removed.kind === 'exercise') {
    return { ...draft, exercises: insertAt(draft.exercises, removed.index, removed.exercise) };
  }
  return updateExercise(draft, removed.key, e => ({ ...e, sets: insertAt(e.sets, removed.index, removed.set) }));
}

/** Reads "3 × 8 × 60 kg" as sets × reps × weight, or sets × seconds × weight for timed exercises. */
export function parseSetsShortcut(text: string, load: LoadType): DraftSet[] | null {
  if (load === 'run') return null;
  const match = text.trim().match(/^(\d{1,2})\s*[x×*]\s*(\d{1,4})(?:\s*[x×*]\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:kg)?)?$/i);
  if (!match) return null;
  const [, count, amount, weight = ''] = match;
  if (Number(count) < 1 || Number(count) > 20 || Number(amount) < 1) return null;
  return Array.from({ length: Number(count) }, () => ({
    ...blankSet(), weight: weight.replace(',', '.'), [load === 'time' ? 'seconds' : 'reps']: amount,
  }));
}

// ---------- Finishing ----------

export interface Issue {
  /** Where to show the message. Missing for the workout itself. */
  exerciseKey?: string;
  setId?: string;
  field: NumberField | 'name' | 'date' | 'exercises' | 'durationMin';
  message: string;
}

/** Accepts "62.5" and "62,5". NaN for anything else. */
const parseNumber = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(',', '.')) : NaN);

const isRealDate = (date: string) => {
  const parsed = new Date(`${date}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
};

const LIMITS: Record<NumberField, { ok: (n: number) => boolean; message: string }> = {
  weight: { ok: n => n <= 2000, message: 'Enter a weight in kg, such as 62.5' },
  reps: { ok: n => Number.isInteger(n) && n >= 1 && n <= 1000, message: 'Enter whole reps, at least 1. To remove a set, delete it' },
  rpe: { ok: n => n >= 1 && n <= 10, message: 'RPE goes from 1 to 10' },
  seconds: { ok: n => n > 0 && n <= 86_400, message: 'Enter the time in seconds' },
  distanceKm: { ok: n => n > 0 && n <= 1000, message: 'Enter the distance in km' },
  minutes: { ok: n => n > 0 && n <= 10_000, message: 'Enter the time in minutes' },
  calories: { ok: n => n <= 100_000, message: 'Enter calories as a number' },
  elevationM: { ok: n => n <= 20_000, message: 'Enter elevation in metres' },
};

const isBlank = (set: DraftSet) => NUMBER_FIELDS.every(f => set[f].trim() === '');

/** An exercise without a known load type can come from old data. Its filled fields show what it is. */
function requiredFields(set: DraftSet, load: LoadType | undefined): NumberField[] {
  const filled = (f: NumberField) => set[f].trim() !== '';
  if (load === 'run' || (!load && (filled('distanceKm') || filled('minutes')))) return ['distanceKm', 'minutes'];
  // The old app only had reps for timed exercises, and those sets must stay editable.
  if (load === 'time') return filled('reps') ? [] : ['seconds'];
  if (!load || load === 'added') return ['reps'];
  return ['weight', 'reps'];
}

/**
 * Turns the draft into a workout, or lists what is missing. Only rows with nothing typed in are left out;
 * a half-filled row is always an issue, never dropped silently.
 * `today` is the user's calendar day.
 */
export function finishDraft(
  draft: Draft,
  loadOf: (exerciseId: string) => LoadType | undefined,
  today: string,
): { workout: Workout; issues: [] } | { workout: null; issues: Issue[] } {
  const issues: Issue[] = [];
  const sets: LoggedSet[] = [];

  const name = draft.name.trim();
  if (name.length < 1 || name.length > 100) issues.push({ field: 'name', message: 'Give the workout a name of up to 100 letters' });
  if (!isRealDate(draft.date)) issues.push({ field: 'date', message: 'Pick a date' });
  else if (draft.date > today) issues.push({ field: 'date', message: 'The date is in the future' });

  let durationMin: number | undefined;
  if (draft.durationMin.trim()) {
    durationMin = parseNumber(draft.durationMin);
    if (!(durationMin > 0 && durationMin <= 1440)) issues.push({ field: 'durationMin', message: 'Enter the duration in minutes' });
  }

  for (const { key, exerciseId, sets: rows } of draft.exercises) {
    const load = loadOf(exerciseId);
    for (const row of rows) {
      if (isBlank(row)) continue;
      const required = requiredFields(row, load);
      const values: Partial<Record<NumberField, number>> = {};
      for (const field of NUMBER_FIELDS) {
        if (!row[field].trim()) {
          if (required.includes(field)) issues.push({ exerciseKey: key, setId: row.id, field, message: LIMITS[field].message });
          continue;
        }
        const n = parseNumber(row[field]);
        if (Number.isNaN(n) || !LIMITS[field].ok(n)) {
          issues.push({ exerciseKey: key, setId: row.id, field, message: LIMITS[field].message });
        } else values[field] = n;
      }
      // No added weight means body weight only.
      if (load === 'added') values.weight ??= 0;
      sets.push(withoutUndefined({ id: row.id, exerciseId, setType: row.setType, runType: row.runType, ...values }));
    }
  }
  if (sets.length === 0) issues.push({ field: 'exercises', message: 'Add at least one set' });
  if (issues.length > 0) return { workout: null, issues };

  return {
    workout: withoutUndefined({
      id: draft.id, name, date: draft.date, createdAt: draft.createdAt, planId: draft.planId,
      durationMin, hardness: draft.hardness ?? undefined, sets, old: draft.old,
    }),
    issues: [],
  };
}
