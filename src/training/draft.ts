import { v4 as uuidv4 } from 'uuid';
import { SetType } from '../types';
import { LoadType } from './exerciseLibrary';
import { parseNumber, readWeight, showWeight, Unit } from './units';
import { byNewest, LoggedSet, Plan, PlannedSet, RunType, withoutUndefined, Workout } from './workout';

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
  /** The unit of the typed weights. Missing means kg. */
  unit?: Unit;
  exercises: DraftExercise[];
  durationMin: string;
  hardness: number | null;
  note: string;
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
  /** The exact stored weight that `weight` was filled in from. It counts as long as the text isn't changed. */
  weightKg?: number;
}

// ---------- Starting ----------

const blankSet = (): DraftSet => ({
  id: uuidv4(), setType: 'Work',
  weight: '', reps: '', rpe: '', seconds: '', distanceKm: '', minutes: '', calories: '', elevationM: '',
});

const toText = (n?: number) => (n === undefined ? '' : String(n));
const weightText = (kg?: number) => (kg === undefined ? {} : { weight: showWeight(kg, 'kg'), weightKg: kg });

/**
 * A suggestion for a new set. RPE, failure and run time are results of the day itself,
 * so they are never copied: an unchanged copy would record something that didn't happen.
 */
export const suggestSet = (from: PlannedSet): DraftSet => ({
  ...blankSet(),
  setType: from.setType === 'Warm-up' ? 'Warm-up' : 'Work',
  ...weightText(from.weight),
  reps: toText(from.reps),
  seconds: toText(from.seconds),
  distanceKm: toText(from.distanceKm),
  runType: from.runType,
});

export const newDraft = (name: string, date: string, exercises: DraftExercise[] = [], planId?: string): Draft => ({
  id: uuidv4(), name, date, createdAt: Date.now(), planId, exercises, durationMin: '', hardness: null, note: '',
});

export const newExercise = (exerciseId: string, sets: DraftSet[]): DraftExercise => ({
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
    const lastWarmUps = last.filter(s => s.setType === 'Warm-up');
    const lastWork = last.filter(s => s.setType !== 'Warm-up');
    let warmUps = 0;
    let work = 0;
    return newExercise(exerciseId, sets.map(planned => {
      const before = planned.setType === 'Warm-up' ? lastWarmUps[warmUps++] : lastWork[work++] ?? lastWork.at(-1);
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
    ...weightText(s.weight),
  })))),
  durationMin: toText(workout.durationMin),
  hardness: workout.hardness ?? null,
  note: workout.note ?? '',
  old: workout.old,
});

/** The same draft with its weights in another unit. New drafts start in kg. */
export function draftIn(draft: Draft, unit: Unit): Draft {
  const from = draft.unit ?? 'kg';
  if (from === unit) return draft;
  const convert = (set: DraftSet): DraftSet => {
    const kg = readWeight(set.weight, from, set.weightKg);
    return Number.isNaN(kg) ? set : { ...set, weight: showWeight(kg, unit), weightKg: kg };
  };
  return { ...draft, unit, exercises: draft.exercises.map(e => ({ ...e, sets: e.sets.map(convert) })) };
}

// ---------- Editing ----------

const updateExercise = (draft: Draft, key: string, change: (e: DraftExercise) => DraftExercise): Draft => ({
  ...draft, exercises: draft.exercises.map(e => (e.key === key ? change(e) : e)),
});

const insertAt = <T>(list: T[], index: number, item: T) => [...list.slice(0, index), item, ...list.slice(index)];

export const addExercise = (draft: Draft, exerciseId: string, workouts: Workout[]): Draft => ({
  ...draft,
  exercises: [
    ...draft.exercises,
    ...draftIn({ ...draft, unit: 'kg', exercises: [newExercise(exerciseId, lastSetsOf(workouts, exerciseId, draft.date).map(suggestSet))] }, draft.unit ?? 'kg').exercises,
  ],
});

/** The new set starts with the previous set's numbers, because most sets repeat. */
export const addSet = (draft: Draft, key: string): Draft =>
  updateExercise(draft, key, e => {
    const previous = e.sets.at(-1);
    if (!previous) return { ...e, sets: [blankSet()] };
    const { setType, weight, weightKg, reps, seconds, distanceKm, runType } = previous;
    const next = { ...blankSet(), weight, weightKg, reps, seconds, distanceKm, runType };
    return { ...e, sets: [...e.sets, { ...next, setType: setType === 'Warm-up' ? 'Warm-up' : 'Work' }] };
  });

export const updateSet = (draft: Draft, key: string, setId: string, change: Partial<Omit<DraftSet, 'id'>>): Draft =>
  updateExercise(draft, key, e => ({ ...e, sets: e.sets.map(s => (s.id === setId ? { ...s, ...change } : s)) }));

/** Swaps an exercise with its neighbour: -1 is up, 1 is down. */
export function moveExercise(draft: Draft, key: string, step: -1 | 1): Draft {
  const from = draft.exercises.findIndex(e => e.key === key);
  const to = from + step;
  if (from < 0 || to < 0 || to >= draft.exercises.length) return draft;
  const exercises = [...draft.exercises];
  [exercises[from], exercises[to]] = [exercises[to], exercises[from]];
  return { ...draft, exercises };
}

export type Removed =
  | { kind: 'set'; key: string; index: number; set: DraftSet }
  | { kind: 'all-sets'; key: string; sets: DraftSet[] }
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
  if (removed.kind === 'all-sets') return updateExercise(draft, removed.key, e => ({ ...e, sets: removed.sets }));
  return updateExercise(draft, removed.key, e => ({ ...e, sets: insertAt(e.sets, removed.index, removed.set) }));
}

/** Reads "3 × 8 × 60 kg" as sets × reps × weight, or sets × seconds × weight for timed exercises. */
export function parseSetsShortcut(text: string, load: LoadType, unit: Unit): DraftSet[] | null {
  if (load === 'run') return null;
  const match = text.trim().match(/^(\d{1,2})\s*[x×*]\s*(\d{1,4})(?:\s*[x×*]\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(kg|lb)?)?$/i);
  if (!match) return null;
  const [, count, amount, weight = '', typedUnit = unit] = match;
  if (typedUnit.toLowerCase() !== unit) return null;
  if (Number(count) < 1 || Number(count) > 20 || Number(amount) < 1) return null;
  return Array.from({ length: Number(count) }, () => ({
    ...blankSet(), weight: weight.replace(',', '.'), [load === 'time' ? 'seconds' : 'reps']: amount,
  }));
}

/** Quick entry replaces the work sets and keeps filled warm-ups. Null when the text can't be read. */
export function applyShortcut(draft: Draft, key: string, text: string, load: LoadType): { draft: Draft; removed: Removed } | null {
  const added = parseSetsShortcut(text, load, draft.unit ?? 'kg');
  const sets = draft.exercises.find(e => e.key === key)?.sets;
  if (!added || !sets) return null;
  const warmUps = sets.filter(s => s.setType === 'Warm-up' && !isBlank(s));
  return {
    draft: updateExercise(draft, key, e => ({ ...e, sets: [...warmUps, ...added] })),
    removed: { kind: 'all-sets', key, sets },
  };
}

// ---------- Finishing ----------

export interface Issue {
  /** Where to show the message. Missing for the workout itself; without setId it is about the whole exercise. */
  exerciseKey?: string;
  setId?: string;
  field: NumberField | 'name' | 'date' | 'exercises' | 'durationMin' | 'note';
  message: string;
}

const isRealDate = (date: string) => {
  const parsed = new Date(`${date}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
};

const MAX_SETS = 500;

export const LIMITS: Record<NumberField, { ok: (n: number) => boolean; message: string; missing?: string }> = {
  /** In kg. The message for lb is in readField. */
  weight: { ok: n => n <= 2000, message: 'Enter a weight in kg, such as 62.5', missing: 'no weight' },
  reps: { ok: n => Number.isInteger(n) && n >= 1 && n <= 1000, message: 'Enter whole reps, at least 1. To remove a set, delete it', missing: 'no reps' },
  rpe: { ok: n => n >= 1 && n <= 10 && Number.isInteger(n * 2), message: 'RPE goes from 1 to 10 in steps of 0.5' },
  seconds: { ok: n => n > 0 && n <= 86_400, message: 'Enter the time in seconds', missing: 'no time' },
  distanceKm: { ok: n => n > 0 && n <= 1000, message: 'Enter the distance in km', missing: 'no distance' },
  minutes: { ok: n => n > 0 && n <= 10_000, message: 'Enter the time in minutes', missing: 'no time' },
  calories: { ok: n => n <= 100_000, message: 'Enter calories as a number' },
  elevationM: { ok: n => n <= 20_000, message: 'Enter elevation in metres' },
};

/** The number typed in one field, with weights in kg, or what is wrong with it. Not for empty fields. */
export function readField(row: DraftSet, field: NumberField, unit: Unit = 'kg'): { value: number; message?: undefined } | { value?: undefined; message: string } {
  const { ok, message } = LIMITS[field];
  const value = field === 'weight' ? readWeight(row.weight, unit, row.weightKg) : parseNumber(row[field]);
  if (!Number.isNaN(value) && ok(value)) return { value };
  return { message: field === 'weight' && unit === 'lb' ? 'Enter a weight in lb, such as 135' : message };
}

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
 * Turns the draft into a workout, or lists what is missing. Only rows with nothing typed in are left out.
 * A half-filled row, or an exercise where every row is empty, is always an issue, never dropped silently.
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

  const note = draft.note.trim();
  if (note.length > 500) issues.push({ field: 'note', message: 'Keep the note under 500 characters' });

  if (draft.exercises.length === 0) issues.push({ field: 'exercises', message: 'Add at least one exercise' });
  for (const { key, exerciseId, sets: rows } of draft.exercises) {
    if (rows.every(isBlank)) {
      issues.push({ exerciseKey: key, field: 'exercises', message: 'This exercise has no sets. Fill one in or remove the exercise.' });
      continue;
    }
    const load = loadOf(exerciseId);
    let workNumber = 0;
    for (const row of rows) {
      // Numbered as on the screen, where warm-ups show a W.
      const label = row.setType === 'Warm-up' ? 'This warm-up' : `Set ${++workNumber}`;
      if (isBlank(row)) continue;
      const required = requiredFields(row, load);
      const values: Partial<Record<NumberField, number>> = {};
      for (const field of NUMBER_FIELDS) {
        if (!row[field].trim()) {
          if (required.includes(field)) {
            const message = `${label} has ${LIMITS[field].missing}. Fill it in or delete the set.`;
            issues.push({ exerciseKey: key, setId: row.id, field, message });
          }
          continue;
        }
        const { value, message } = readField(row, field, draft.unit);
        if (message) issues.push({ exerciseKey: key, setId: row.id, field, message });
        else values[field] = value;
      }
      // No added weight means body weight only.
      if (load === 'added') values.weight ??= 0;
      sets.push(withoutUndefined({ id: row.id, exerciseId, setType: row.setType, runType: row.runType, ...values }));
    }
  }
  if (sets.length > MAX_SETS) issues.push({ field: 'exercises', message: `A workout can have up to ${MAX_SETS} sets` });
  if (issues.length > 0) return { workout: null, issues };

  return {
    workout: withoutUndefined({
      id: draft.id, name, date: draft.date, createdAt: draft.createdAt, planId: draft.planId,
      durationMin, hardness: draft.hardness ?? undefined, note: note || undefined, sets, old: draft.old,
    }),
    issues: [],
  };
}
