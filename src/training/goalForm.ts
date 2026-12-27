import { v4 as uuidv4 } from 'uuid';
import { parseBodyWeight, WEIGHT_ERROR } from './bodyWeight';
import { Catalog, CatalogExercise, recentExercises } from './catalog';
import { LIMITS, parseNumber } from './draft';
import { activeGoals, currentOf, goalPoints, GoalSource, Measure } from './goals';
import { Goal, Workout } from './workout';

/** A goal while it is being typed. Numbers are text. */
export interface GoalForm {
  /** Empty for a new goal. */
  id: string;
  type: Goal['type'] | '';
  exerciseId: string;
  reps: string;
  distanceKm: string;
  start: string;
  target: string;
  endDate: string;
}

export const BLANK_GOAL: GoalForm = { id: '', type: '', exerciseId: '', reps: '5', distanceKm: '5', start: '', target: '', endDate: '' };

/** "64:00", "1:04:00" or "64.5" as minutes. */
export function parseMinutes(text: string): number {
  const parts = text.trim().split(':');
  if (parts.length === 1) return parseNumber(text);
  if (parts.length > 3 || !parts.every((p, i) => (i === 0 ? /^\d+$/ : /^[0-5]\d$/).test(p))) return NaN;
  return parts.reduce((total, p) => total * 60 + Number(p), 0) / 60;
}

const asText = (type: Goal['type'], value: number) => {
  if (type !== 'run-time') return String(Math.round(value * 100) / 100);
  const seconds = Math.round(value * 60);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The exercises that fit this type of goal, the ones done most often first. */
export function exercisesFor(type: GoalForm['type'], catalog: Catalog, workouts: Workout[], chosen = ''): CatalogExercise[] {
  const fits = (e: CatalogExercise) => (type === 'reps' ? e.load === 'added' : type === 'weight' && ['total', 'per-hand', 'machine'].includes(e.load));
  const counts = new Map<string, number>();
  for (const w of workouts) for (const id of new Set(w.sets.map(s => s.exerciseId))) counts.set(id, (counts.get(id) ?? 0) + 1);
  return catalog.all.filter(e => fits(e) && (!catalog.isHidden(e.id) || e.id === chosen))
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
}

/** What is measured, once enough is chosen. */
function measureOf(form: GoalForm): Measure | null {
  const reps = parseNumber(form.reps);
  switch (form.type) {
    case 'reps': return form.exerciseId ? { type: 'reps', exerciseId: form.exerciseId } : null;
    case 'weight': return form.exerciseId && LIMITS.reps.ok(reps) ? { type: 'weight', exerciseId: form.exerciseId, reps } : null;
    case 'body-weight': return { type: 'body-weight' };
    case 'run-time': return { type: 'run-time', distanceKm: Number(form.distanceKm) };
    default: return null;
  }
}

/** Another exercise or type has other results, so the start is filled in again. */
export function changeMeasure(form: GoalForm, change: Partial<GoalForm>, source: GoalSource): GoalForm {
  const next = { ...form, ...change };
  if (change.type && change.type !== form.type) {
    next.target = '';
    const fitting = exercisesFor(change.type, source.catalog, source.workouts);
    if (!fitting.some(e => e.id === next.exerciseId)) {
      const usual = change.type === 'reps' ? 'pull-up' : 'bench-press';
      const isKnown = recentExercises(source.workouts, Infinity).includes(fitting[0]?.id);
      next.exerciseId = (isKnown ? undefined : fitting.find(e => e.id === usual)?.id) ?? fitting[0]?.id ?? '';
    }
  }
  const measure = measureOf(next);
  const now = measure && currentOf(measure.type, goalPoints(measure, source));
  return { ...next, start: now && measure ? asText(measure.type, measure.type === 'body-weight' ? Math.round(now * 10) / 10 : now) : '' };
}

export function editGoal(goal: Goal): GoalForm {
  return {
    ...BLANK_GOAL, id: goal.id, type: goal.type, target: asText(goal.type, goal.target),
    ...('exerciseId' in goal && { exerciseId: goal.exerciseId }),
    ...('reps' in goal && { reps: String(goal.reps) }),
    ...('distanceKm' in goal && { distanceKm: String(goal.distanceKm) }),
    ...('endDate' in goal && { endDate: goal.endDate, start: asText(goal.type, goal.start) }),
  };
}

/** Whether the form still measures the same as the saved goal. If not, the goal starts again today. */
export const isSameMeasure = (form: GoalForm, saved: Goal | undefined) =>
  !!saved && form.type === saved.type && JSON.stringify(measureOf(form)) === JSON.stringify(measureOf(editGoal(saved)));

export type FinishedGoal = { goal: Goal; error?: undefined } | { goal?: undefined; error: string };

/** Turns the form into a goal, or says what is missing. `today` is the user's calendar day. */
export function finishGoal(form: GoalForm, goals: Goal[], today: string): FinishedGoal {
  const { type } = form;
  if (!type) return { error: 'Choose what you want to reach' };
  const saved = goals.find(g => g.id === form.id);
  const same = isSameMeasure(form, saved);
  const base = {
    id: form.id || uuidv4(), createdAt: saved?.createdAt ?? Date.now(), startDate: same ? saved!.startDate : today,
    ...(saved?.finishedDate && { finishedDate: saved.finishedDate }),
  };

  if (type === 'weekly-km') {
    const target = parseNumber(form.target);
    if (!LIMITS.distanceKm.ok(target)) return { error: 'Enter the kilometres per week, such as 20' };
    if (activeGoals(goals).some(g => g.type === type && g.id !== form.id)) return { error: 'You already have a goal for kilometres every week. Edit that one.' };
    return { goal: { ...base, type, start: 0, target } };
  }

  if ((type === 'reps' || type === 'weight') && !form.exerciseId) return { error: 'Choose an exercise' };
  const measure = measureOf(form);
  if (!measure) return { error: 'Enter for how many reps, as a whole number' };

  const read = (text: string) => {
    if (type === 'run-time') return parseMinutes(text);
    return type === 'body-weight' ? parseBodyWeight(text) ?? NaN : parseNumber(text);
  };
  const isAllowed = (n: number) => {
    switch (type) {
      case 'reps': return Number.isInteger(n) && n <= 1000;
      case 'weight': return LIMITS.weight.ok(n);
      case 'body-weight': return n > 0;
      case 'run-time': return LIMITS.minutes.ok(n);
    }
  };
  const example = { reps: 'Use a whole number', weight: 'Use kg, such as 62.5', 'body-weight': WEIGHT_ERROR, 'run-time': 'Use minutes, such as 25:00' }[type];
  const problem = (text: string, missing: string) => (text.trim() === '' ? missing : type === 'body-weight' ? example : `${missing}. ${example}`);

  let start = read(form.start);
  let target = read(form.target);
  if (!isAllowed(start)) return { error: problem(form.start, 'Enter where you are now') };
  if (!isAllowed(target) || target === 0) return { error: problem(form.target, 'Enter your target') };
  // What wasn't retyped keeps its exact value.
  if (same && form.start === editGoal(saved!).start) start = saved!.start;
  if (same && form.target === editGoal(saved!).target) target = saved!.target;

  if (target === start) return { error: 'The target is the same as the start' };
  if ((type === 'reps' || type === 'weight') && target < start) return { error: `The target must be higher than ${asText(type, start)} ${type === 'reps' ? 'reps' : 'kg'}` };
  if (type === 'run-time' && target > start) return { error: `The target must be faster than ${asText(type, start)}` };
  if (!form.endDate) return { error: 'Choose an end date' };
  if (form.endDate <= today) return { error: 'The end date must be in the future' };
  return { goal: { ...base, ...measure, start, target, endDate: form.endDate } };
}
