import { describe, expect, it } from 'vitest';
import { describeSets, fieldsOf } from '../log/format';
import { buildCatalog } from './catalog';
import { addExercise, addSet, applyShortcut, draftIn, editWorkout, finishDraft, startEmpty, startFromPlan, updateSet } from './draft';
import { getLibraryExercise } from './exerciseLibrary';
import { changeMeasure, BLANK_GOAL, editGoal, finishGoal, GoalForm, goalFormIn } from './goalForm';
import { editPlan, finishPlan } from './plan';
import { newRecords } from './records';
import { readWeight, showWeight, toKg } from './units';
import { Goal, LoggedSet, Workout } from './workout';

const TODAY = '2026-12-27';
const loadOf = (id: string) => getLibraryExercise(id)?.load;
const make = (id: string, date: string, weights: number[]): Workout => ({
  id, name: 'W', date, createdAt: 1,
  sets: weights.map((weight, i): LoggedSet => ({ id: `${id}${i}`, exerciseId: 'bench-press', setType: 'Work', weight, reps: 5 })),
});
const weightsOf = (draft: Parameters<typeof finishDraft>[0]) => finishDraft(draft, loadOf, TODAY).workout!.sets.map(s => s.weight);

describe('pounds', () => {
  it('converts by hand-calculated numbers', () => {
    // 100 lb × 0.45359237 = 45.359237 kg. 60 kg ÷ 0.45359237 = 132.277 lb.
    expect(toKg(100, 'lb')).toBe(45.3592);
    expect(showWeight(60, 'lb')).toBe('132.3');
    expect(showWeight(61.25, 'kg')).toBe('61.25');
    expect(readWeight('62,5', 'kg')).toBe(62.5);
    expect(readWeight('heavy', 'lb')).toBeNaN();
  });

  it('shows every typed pound again as it was', () => {
    for (let tenths = 1; tenths <= 10_000; tenths++) {
      const typed = String(tenths / 10);
      expect(showWeight(readWeight(typed, 'lb'), 'lb')).toBe(typed);
    }
  });

  it('keeps the exact stored weight until another one is typed', () => {
    const saved = make('w', TODAY, [60, 62.5, 61.25, 12.3456]);
    const inLb = draftIn(editWorkout(saved), 'lb');
    expect(inLb.exercises[0].sets.map(s => s.weight)).toEqual(['132.3', '137.8', '135', '27.2']);
    expect(weightsOf(inLb)).toEqual([60, 62.5, 61.25, 12.3456]);
    expect(weightsOf(draftIn(inLb, 'kg'))).toEqual([60, 62.5, 61.25, 12.3456]);
    expect(draftIn(inLb, 'kg').exercises[0].sets[1].weight).toBe('62.5');
    const { key, sets } = inLb.exercises[0];
    expect(weightsOf(updateSet(inLb, key, sets[0].id, { weight: '135' }))[0]).toBe(61.235);
  });

  it('converts a half-finished workout and leaves other text alone', () => {
    let draft = draftIn(addExercise(startEmpty('W', TODAY), 'bench-press', []), 'lb');
    const { key, sets: [first] } = draft.exercises[0];
    draft = addSet(updateSet(draft, key, first.id, { weight: '135', reps: '5' }), key);
    draft = updateSet(draft, key, draft.exercises[0].sets[1].id, { weight: '13x' });
    const inKg = draftIn(draft, 'kg');
    expect(inKg.exercises[0].sets.map(s => [s.weight, s.reps])).toEqual([['61.24', '5'], ['13x', '5']]);
    expect(draftIn(inKg, 'lb').exercises[0].sets[0].weight).toBe('135');
    expect(finishDraft(draft, loadOf, TODAY).issues[0].message).toContain('in lb');
  });

  it('fills in last time, quick entry and plans in pounds', () => {
    const last = make('w', '2026-12-20', [60]);
    const draft = addExercise(draftIn(startEmpty('W', TODAY), 'lb'), 'bench-press', [last]);
    expect(draft.exercises[0].sets[0].weight).toBe('132.3');
    const { key } = draft.exercises[0];
    expect(weightsOf(draft)).toEqual([60]);
    expect(weightsOf(applyShortcut(draft, key, '2x5x135 lb', 'total')!.draft)).toEqual([61.235, 61.235]);
    expect(applyShortcut(draft, key, '2x5x60kg', 'total')).toBeNull();

    const plan = { id: 'p', name: 'P', items: [{ exerciseId: 'bench-press', sets: [{ setType: 'Work' as const, weight: 50, reps: 5 }] }] };
    expect(finishPlan(draftIn(editPlan(plan), 'lb'), loadOf).plan).toEqual(plan);
    expect(weightsOf(draftIn(startFromPlan(plan, TODAY, [last]), 'lb'))).toEqual([50]);
  });

  it('describes sets in pounds, typed or saved', () => {
    expect(fieldsOf('total', 'lb').labelA).toBe('lb total');
    expect(describeSets('total', make('w', TODAY, [60, 60]).sets, 'lb')).toBe('2 × 5 × 132.3 lb');
    expect(describeSets('total', draftIn(editWorkout(make('w', TODAY, [60])), 'lb').exercises[0].sets, 'lb')).toBe('1 × 5 × 132.3 lb');
  });

  it('makes no record of a rounding difference', () => {
    const before = make('a', '2026-12-20', [60]);
    const again = make('b', TODAY, [readWeight('132.3', 'lb')]);
    expect(newRecords(again, [before], loadOf)).toEqual([]);
    expect(newRecords(make('c', TODAY, [readWeight('135', 'lb')]), [before], loadOf)).toMatchObject([{ kind: 'weight', before: 60 }]);
  });
});

describe('goals in pounds', () => {
  const source = { workouts: [make('w', '2026-12-20', [60])], weights: [{ day: '2026-12-26', kg: 68.0389 }], catalog: buildCatalog() };
  const form = (change: Partial<GoalForm>): GoalForm => ({ ...changeMeasure({ ...BLANK_GOAL, unit: 'lb' }, change, source), endDate: '2027-03-01' });

  it('starts at the exact result and stores the target in kg', () => {
    const lift = form({ type: 'weight', exerciseId: 'bench-press' });
    expect(lift.start).toBe('132.3');
    expect(finishGoal({ ...lift, target: '185' }, [], TODAY).goal).toMatchObject({ start: 60, target: 83.9146 });
    expect(finishGoal({ ...lift, target: '100' }, [], TODAY).error).toBe('The target must be higher than 132.3 lb');
    const body = form({ type: 'body-weight' });
    expect(body.start).toBe('150');
    expect(finishGoal({ ...body, target: '140' }, [], TODAY).goal).toMatchObject({ start: 68.0389, target: 63.5029 });
    expect(finishGoal({ ...body, target: '30' }, [], TODAY).error).toContain('45 to 880 lb');
  });

  it('keeps a saved goal the same when nothing was retyped, in either unit', () => {
    const goal: Goal = { id: 'g', createdAt: 1, type: 'body-weight', startDate: '2026-12-01', start: 70, target: 66, endDate: '2027-03-01' };
    expect(finishGoal(editGoal(goal, 'lb'), [goal], TODAY).goal).toEqual(goal);
    expect(finishGoal(goalFormIn(goalFormIn(editGoal(goal, 'kg'), 'lb'), 'kg'), [goal], TODAY).goal).toEqual(goal);
  });
});
