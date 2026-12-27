import { v4 as uuidv4 } from 'uuid';
import type { LoadType } from './exerciseLibrary';
import { addExercise, Draft, Issue, LIMITS, newDraft, newExercise, parseNumber, repeatWorkout, suggestSet } from './draft';
import { Plan, PlannedSet, withoutUndefined, Workout } from './workout';

/*
 * A plan is edited with the same list as a workout, so adding, moving, deleting and undo work the same way.
 * Only the numbers that can be planned are used. RPE, failure and run time are results and are left out.
 */

const PLANNED_FIELDS = ['weight', 'reps', 'seconds', 'distanceKm'] as const;

export const newPlan = (): Draft => newDraft('', '');

export const editPlan = (plan: Plan): Draft => ({
  ...newDraft(plan.name, '', plan.items.map(i => newExercise(i.exerciseId, i.sets.map(suggestSet)))), id: plan.id,
});

export const planFromWorkout = (workout: Workout): Draft => ({ ...repeatWorkout(workout, ''), planId: undefined });

/** Starts with last time's sets, but without the weights: an empty weight follows the last training. */
export function addToPlan(draft: Draft, exerciseId: string, workouts: Workout[], today: string): Draft {
  const { exercises } = addExercise({ ...draft, date: today }, exerciseId, workouts);
  const added = exercises[exercises.length - 1];
  return { ...draft, exercises: [...draft.exercises, { ...added, sets: added.sets.map(s => ({ ...s, weight: '' })) }] };
}

export const copyPlan = (plan: Plan): Plan => ({ ...plan, id: uuidv4(), name: `${plan.name.slice(0, 95)} copy` });

/** Turns the edited list into a plan, or lists what is wrong. Empty fields are fine: they mean "not planned". */
export function finishPlan(draft: Draft, loadOf: (id: string) => LoadType | undefined): { plan: Plan | null; issues: Issue[] } {
  const issues: Issue[] = [];
  const name = draft.name.trim();
  if (!name || name.length > 100) issues.push({ field: 'name', message: 'Give the plan a name' });
  if (draft.exercises.length === 0) issues.push({ field: 'exercises', message: 'Add at least one exercise' });

  const items = draft.exercises.map(({ key, exerciseId, sets }) => {
    const planned = sets.map((row): PlannedSet => {
      const values: Partial<Record<(typeof PLANNED_FIELDS)[number], number>> = {};
      for (const field of PLANNED_FIELDS) {
        if (!row[field].trim()) continue;
        const n = parseNumber(row[field]);
        if (Number.isNaN(n) || !LIMITS[field].ok(n)) issues.push({ exerciseKey: key, setId: row.id, field, message: LIMITS[field].message });
        else values[field] = n;
      }
      return withoutUndefined({ setType: row.setType, runType: loadOf(exerciseId) === 'run' ? row.runType : undefined, ...values });
    });
    // One untouched row means nothing is planned, so the last training is used as it was.
    const untouched = planned.length === 1 && Object.keys(planned[0]).length === 1 && planned[0].setType === 'Work';
    return { exerciseId, sets: untouched ? [] : planned };
  });
  return { plan: issues.length > 0 ? null : { id: draft.id, name, items }, issues };
}
