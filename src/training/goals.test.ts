import { expect, it } from 'vitest';
import { buildCatalog } from './catalog';
import { BLANK_GOAL, changeMeasure, editGoal, finishGoal, GoalForm, parseMinutes } from './goalForm';
import { goalPoints, GoalSource, progressOf, weeklyKmTarget, weeklyProgress } from './goals';
import { Goal, LoggedSet, Profile, Workout } from './workout';

const catalog = buildCatalog();
type Sets = Omit<LoggedSet, 'id' | 'exerciseId'>[];
const workout = (date: string, exerciseId: string, sets: Sets): Workout =>
  ({ id: date + exerciseId, name: 'W', date, createdAt: 0, sets: sets.map((s, i) => ({ setType: 'Work', ...s, id: `${date}${i}`, exerciseId })) });
const source = (workouts: Workout[] = [], weights: GoalSource['weights'] = []): GoalSource => ({ workouts, weights, catalog });
const pullUps = (date: string, reps: number) => workout(date, 'pull-up', [{ weight: 0, reps }]);

const TODAY = '2026-12-27';
const base = { id: 'g', createdAt: 1 };
/** 12 to 30 pull-ups in 12 weeks, the example of the specification. */
const PULL_UPS = { ...base, type: 'reps', exerciseId: 'pull-up', start: 12, target: 30, startDate: '2026-11-29', endDate: '2027-02-21' } as const;

it('splits 12 to 30 pull-ups into six levels of 3', () => {
  const progress = progressOf(PULL_UPS, source([pullUps('2026-12-02', 14), pullUps('2026-12-09', 15), pullUps('2026-12-16', 17), pullUps('2026-12-23', 18)]), TODAY);
  // 6 of 18 reps done = 33%. 28 of 84 days gone = 33%. 12 reps in 8 weeks = 1.5.
  expect(progress).toMatchObject({ now: 18, left: 12, levels: 6, levelsDone: 2, nextLevel: 21, status: 'on-track', perWeek: 1.5 });
  expect(progress.way).toBeCloseTo(1 / 3);
  // The line rises 0.2 reps a day and is at 16 on 12.5 Dec: (30 − 16) ÷ 0.2 = 70 days later, 20.5 Feb.
  expect(progress.forecast).toBe('2027-02-21');
});

it('counts only results since the start, without warm-ups, added weight or assisted reps', () => {
  const sets: Sets = [{ setType: 'Warm-up', weight: 0, reps: 25 }, { weight: 10, reps: 20 }, { weight: 0, reps: 13 }];
  expect(goalPoints(PULL_UPS, source([workout('2026-12-20', 'pull-up', sets)]))).toEqual([{ day: '2026-12-20', value: 13 }]);
  expect(goalPoints({ type: 'reps', exerciseId: 'assisted-pull-up' }, source([workout('2026-12-20', 'assisted-pull-up', [{ weight: 20, reps: 12 }])]))).toEqual([]);
  expect(progressOf(PULL_UPS, source([pullUps('2026-11-01', 20)]), TODAY)).toMatchObject({ now: 12, points: [], status: 'few', forecast: null });
});

it('says ahead or behind only beyond 10 points', () => {
  // 100 days, 50 gone. The way is 100 kg long, so 1 kg is 1 point.
  const goal = { ...base, type: 'weight', exerciseId: 'squat', reps: 5, start: 100, target: 200, startDate: '2026-11-07', endDate: '2027-02-15' } as const;
  const statusAt = (weight: number) => progressOf(goal, source(['2026-12-20', '2026-12-21', '2026-12-22'].map(d => workout(d, 'squat', [{ weight, reps: 6 }, { weight: 300, reps: 4 }]))), TODAY).status;
  expect([139, 140, 160, 161, 200].map(statusAt)).toEqual(['behind', 'on-track', 'on-track', 'ahead', 'reached']);
});

it('uses the 7-day average for body weight, and a lower target counts downwards', () => {
  const goal = { ...base, type: 'body-weight', start: 70, target: 66, startDate: '2026-12-01', endDate: '2027-01-30' } as const;
  const weights = [{ day: '2026-12-25', kg: 68.4 }, { day: '2026-12-26', kg: 67.6 }, { day: '2026-12-27', kg: 68 }];
  const progress = progressOf(goal, source([], weights), TODAY);
  // Mean 68: half of the way, 26 of 60 days gone = 43%. The average fell by 0.4 in 2 days.
  expect(progress).toMatchObject({ status: 'on-track', levelsDone: 3 });
  expect(progress.now).toBeCloseTo(68);
  expect(progress.nextLevel).toBeCloseTo(70 - (4 / 6) * 4);
});

it('takes a distance only from runs up to 5% longer, with the time of every part', () => {
  const run = (date: string, ...parts: [number, number?][]) => workout(date, 'running', parts.map(([distanceKm, minutes]) => ({ distanceKm, minutes })));
  const runs = [run('2026-12-01', [9.9, 50]), run('2026-12-02', [10, 66]), run('2026-12-03', [10.5, 65]), run('2026-12-04', [10.6, 60]), run('2026-12-05', [5, 30], [5])];
  expect(goalPoints({ type: 'run-time', distanceKm: 10 }, source(runs)).map(p => p.value)).toEqual([66, 65]);
  const goal = { ...base, type: 'run-time', distanceKm: 10, start: 66, target: 64, startDate: '2026-12-01', endDate: '2027-01-30' } as const;
  expect(progressOf(goal, source(runs), TODAY)).toMatchObject({ now: 65, left: 1, way: 0.5, levelsDone: 3, status: 'few' });
});

it('gives no forecast when the results lead away from the target', () => {
  const falling = [pullUps('2026-12-02', 18), pullUps('2026-12-09', 16), pullUps('2026-12-16', 14)];
  expect(progressOf(PULL_UPS, source(falling), TODAY).forecast).toBeNull();
  const sameDay = [1, 2, 3].map(n => ({ ...pullUps('2026-12-20', 12 + n), id: String(n) }));
  expect(progressOf(PULL_UPS, source(sameDay), TODAY)).toMatchObject({ now: 15, trend: null, forecast: null });
});

it('shows a finished goal as it was on its last day', () => {
  const later = source([pullUps('2026-12-10', 15), pullUps('2026-12-20', 30)]);
  expect(progressOf({ ...PULL_UPS, finishedDate: '2026-12-12' }, later, TODAY).now).toBe(15);
});

it('counts the kilometres of this week and the weeks that reached the target', () => {
  const run = (date: string, km: number) => workout(date, 'running', [{ distanceKm: km, minutes: 30 }]);
  // Today is Sunday. The weeks start on 21, 14 and 7 December.
  const runs = source([run('2026-12-21', 4), run('2026-12-27', 2), run('2026-12-14', 20), run('2026-12-13', 19)]);
  expect(weeklyProgress(20, runs, TODAY)).toMatchObject({ now: 6, left: 14, way: 0.3, status: 'this-week', weeksReached: 1 });
  expect(weeklyProgress(6, runs, TODAY)).toMatchObject({ left: 0, status: 'reached', weeksReached: 3 });
});

it('takes the weekly target from the goal first, then from the settings', () => {
  const profile = { weeklyKmTarget: 15 } as Profile;
  const goal: Goal = { ...base, type: 'weekly-km', startDate: TODAY, start: 0, target: 20 };
  expect(weeklyKmTarget([goal], profile)).toBe(20);
  expect(weeklyKmTarget([{ ...goal, finishedDate: TODAY }], profile)).toBe(15);
  expect(weeklyKmTarget([], {} as Profile)).toBeUndefined();
});

const form = (change: Partial<GoalForm>): GoalForm => ({ ...BLANK_GOAL, exerciseId: 'pull-up', start: '18', target: '30', endDate: '2027-03-21', type: 'reps', ...change });
const errorOf = (change: Partial<GoalForm>) => finishGoal(form(change), [], TODAY).error;

it('fills in the start from the best result', () => {
  const squats = workout('2026-12-20', 'squat', [{ weight: 61.25, reps: 5 }, { weight: 70, reps: 3 }]);
  expect(changeMeasure(BLANK_GOAL, { type: 'weight', exerciseId: 'squat' }, source([squats])).start).toBe('61.25');
  expect(changeMeasure(BLANK_GOAL, { type: 'weight' }, source([squats])).exerciseId).toBe('squat');
  expect(changeMeasure(BLANK_GOAL, { type: 'reps' }, source([squats]))).toMatchObject({ exerciseId: 'pull-up', start: '' });
  expect(changeMeasure(BLANK_GOAL, { type: 'weekly-km' }, source([squats])).start).toBe('');
});

it('says what is missing or impossible', () => {
  expect(errorOf({ type: '' })).toBe('Choose what you want to reach');
  expect(errorOf({ start: '' })).toBe('Enter where you are now');
  expect(errorOf({ target: '' })).toBe('Enter your target');
  expect(errorOf({ target: '20.5' })).toBe('Enter your target. Use a whole number');
  expect(errorOf({ target: '18' })).toBe('The target is the same as the start');
  expect(errorOf({ target: '15' })).toBe('The target must be higher than 18 reps');
  expect(errorOf({ endDate: '' })).toBe('Choose an end date');
  expect(errorOf({ endDate: TODAY })).toBe('The end date must be in the future');
  expect(errorOf({ type: 'run-time', distanceKm: '10', start: '64:00', target: '66:00' })).toBe('The target must be faster than 64:00');
  expect(errorOf({ type: 'weight', reps: '0' })).toContain('how many reps');
  expect(errorOf({ type: 'body-weight', start: '68', target: '6' })).toContain('20 to 400');
  expect(errorOf({ type: 'weekly-km', target: '0' })).toContain('kilometres per week');
});

it('saves only the fields that belong to the type', () => {
  const { goal } = finishGoal(form({ type: 'weekly-km', target: '20' }), [], TODAY);
  expect(goal).toMatchObject({ type: 'weekly-km', start: 0, target: 20, startDate: TODAY });
  expect(Object.keys(goal!).sort()).toEqual(['createdAt', 'id', 'start', 'startDate', 'target', 'type']);
  expect(finishGoal(form({ type: 'weekly-km', target: '25' }), [goal!], TODAY).error).toContain('already have');
  expect(finishGoal({ ...editGoal(goal!, 'kg'), target: '25' }, [goal!], TODAY).goal).toEqual({ ...goal, target: 25 });
});

it('keeps the start of an edited goal, but starts again when it measures something else', () => {
  expect(finishGoal({ ...editGoal(PULL_UPS, 'kg'), target: '25' }, [PULL_UPS], TODAY).goal).toEqual({ ...PULL_UPS, target: 25 });
  expect(finishGoal({ ...editGoal(PULL_UPS, 'kg'), exerciseId: 'dip' }, [PULL_UPS], TODAY).goal).toMatchObject({ id: 'g', exerciseId: 'dip', startDate: TODAY });
});

it('reads minutes and seconds', () => {
  expect(parseMinutes('64:30')).toBe(64.5);
  expect(parseMinutes('1:04:00')).toBe(64);
  expect(parseMinutes('25,5')).toBe(25.5);
  expect(parseMinutes('25:7')).toBeNaN();
  expect(parseMinutes('25:75')).toBeNaN();
});
