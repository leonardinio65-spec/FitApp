import { addDays, averageOn, dayNumber, WeightDay } from './bodyWeight';
import type { Catalog } from './catalog';
import { daysOf, topSet } from './results';
import { mondayOf, runsOf, summariseWeek } from './summary';
import { Goal, Profile, Workout } from './workout';

export type DatedGoal = Exclude<Goal, { type: 'weekly-km' }>;
export interface GoalPoint { day: string; value: number }
export interface GoalSource { workouts: Workout[]; weights: WeightDay[]; catalog: Catalog }

/** A forecast and a status need this many results in the last 6 weeks. */
const RECENT_DAYS = 42;
const MIN_RESULTS = 3;
const MAX_LEVELS = 6;
/** A run may be up to 5% longer than the distance of the goal. It is never taken from part of a longer run. */
const LONGEST_SHARE = 1.05;
/** A forecast more than two years ahead says nothing useful. */
const FORECAST_DAYS = 730;
/** Absorbs rounding, so 3 of 6 equal steps is not 2.9999. */
const TINY = 1e-9;

/** What a goal measures, without its start and target. */
export type Measure =
  | { type: 'reps'; exerciseId: string }
  | { type: 'weight'; exerciseId: string; reps: number }
  | { type: 'body-weight' }
  | { type: 'run-time'; distanceKm: number };

/** Every result that counts for a goal, oldest first. Assisted reps and warm-ups never count. */
export function goalPoints(goal: Measure, { workouts, weights, catalog }: GoalSource): GoalPoint[] {
  const perDay = (exerciseId: string, best: (sets: Workout['sets']) => number | undefined) =>
    daysOf(workouts, exerciseId).flatMap(({ workout, sets }) => {
      const value = best(sets);
      return value ? [{ day: workout.date, value }] : [];
    });
  switch (goal.type) {
    case 'reps':
      if (catalog.loadOf(goal.exerciseId) !== 'added') return [];
      return perDay(goal.exerciseId, sets => topSet(sets, 'added', 'reps')?.value);
    case 'weight':
      return perDay(goal.exerciseId, sets => topSet(sets.filter(s => (s.reps ?? 0) >= goal.reps), 'total', 'weight')?.value);
    case 'body-weight':
      return weights.map(w => ({ day: w.day, value: averageOn(weights, w.day)! }));
    case 'run-time':
      return runsOf(workouts, catalog)
        .filter(r => r.km >= goal.distanceKm - TINY && r.km <= goal.distanceKm * LONGEST_SHARE + TINY)
        // Without the time of every part, the total would look too fast.
        .filter(r => r.workout.sets.every(s => !s.distanceKm || s.minutes))
        .map(r => ({ day: r.workout.date, value: r.minutes }));
  }
}

/** Where the user is now: the 7-day average for body weight, otherwise the best result. */
export function currentOf(type: Measure['type'], points: GoalPoint[]): number | null {
  if (points.length === 0) return null;
  const values = points.map(p => p.value);
  if (type === 'body-weight') return values[values.length - 1];
  return type === 'run-time' ? Math.min(...values) : Math.max(...values);
}

export type GoalStatus = 'reached' | 'ahead' | 'on-track' | 'behind' | 'few' | 'this-week';

export interface DatedProgress {
  /** Results since the start. */
  points: GoalPoint[];
  now: number;
  left: number;
  /** Share of the way from start to target, 0 to 1. */
  way: number;
  status: GoalStatus;
  levels: number;
  levelsDone: number;
  /** Null when every level is done. */
  nextLevel: number | null;
  /** Change needed per week. Null when the target is reached or the end date has passed. */
  perWeek: number | null;
  /** The straight line through the recent results. */
  trend: ((day: string) => number) | null;
  /** The day that line reaches the target. An estimate. */
  forecast: string | null;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export const weeksUntil = (endDate: string, today: string) => Math.max(1, Math.round((dayNumber(endDate) - dayNumber(today)) / 7));

/** A finished goal is shown as it was on its last day. */
export function progressOf(goal: DatedGoal, source: GoalSource, today: string): DatedProgress {
  const asOf = goal.finishedDate ?? today;
  const { start, target, startDate, endDate } = goal;
  const points = goalPoints(goal, source).filter(p => p.day >= startDate && p.day <= asOf);
  const now = currentOf(goal.type, points) ?? start;

  const way = clamp((now - start) / (target - start));
  const time = clamp((dayNumber(asOf) - dayNumber(startDate)) / (dayNumber(endDate) - dayNumber(startDate)));
  const reached = way >= 1 - TINY;
  const recent = points.filter(p => p.day >= addDays(asOf, -RECENT_DAYS));
  const lead = (way - time) * 100;
  const status: GoalStatus = reached ? 'reached' : recent.length < MIN_RESULTS ? 'few'
    : lead > 10 + TINY ? 'ahead' : lead < -10 - TINY ? 'behind' : 'on-track';

  const span = Math.abs(target - start);
  const levels = goal.type === 'reps' ? Math.min(MAX_LEVELS, span) : MAX_LEVELS;
  const levelsDone = Math.floor(way * levels + TINY);
  const next = start + ((target - start) / levels) * (levelsDone + 1);

  const line = reached || recent.length < MIN_RESULTS ? null : fitLine(recent);
  let forecast: string | null = null;
  // A line that doesn't lead towards the target has no day to show.
  if (line && line.slope * (target - now) > 0) {
    const day = Math.round(line.middle + (target - line.mean) / line.slope);
    const ahead = day - dayNumber(asOf);
    if (ahead > 0 && ahead <= FORECAST_DAYS) forecast = addDays(asOf, ahead);
  }

  return {
    points, now, way, status, levels, levelsDone, forecast,
    left: reached ? 0 : Math.abs(target - now),
    nextLevel: reached ? null : goal.type === 'reps' ? Math.ceil(next - TINY) : next,
    perWeek: reached || endDate <= asOf ? null : Math.abs(target - now) / weeksUntil(endDate, asOf),
    trend: line && (day => line.mean + line.slope * (dayNumber(day) - line.middle)),
  };
}

/** Least squares. Null when all results are from one day. */
function fitLine(points: GoalPoint[]) {
  const days = points.map(p => dayNumber(p.day));
  const average = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;
  const middle = average(days);
  const mean = average(points.map(p => p.value));
  const spread = days.reduce((sum, d) => sum + (d - middle) ** 2, 0);
  if (spread === 0) return null;
  return { middle, mean, slope: points.reduce((sum, p, i) => sum + (days[i] - middle) * (p.value - mean), 0) / spread };
}

const WEEKS = 12;

/** Kilometres of this week, and in how many of the last 12 weeks the target was reached. */
export function weeklyProgress(target: number, { workouts, catalog }: GoalSource, today: string) {
  const kmOf = (monday: string) => summariseWeek(workouts, catalog, monday).km;
  const monday = mondayOf(today);
  const weeks = Array.from({ length: WEEKS }, (_, i) => kmOf(addDays(monday, -7 * i)));
  const isReached = (km: number) => km >= target - TINY;
  const now = weeks[0];
  return {
    now, left: isReached(now) ? 0 : target - now, way: clamp(now / target),
    status: (isReached(now) ? 'reached' : 'this-week') as GoalStatus,
    weeks: WEEKS, weeksReached: weeks.filter(isReached).length,
  };
}

export const activeGoals = (goals: Goal[]) => goals.filter(g => !g.finishedDate);

/** The weekly goal is the target. Without one, the number from the settings counts. */
export const weeklyKmTarget = (goals: Goal[], profile: Profile): number | undefined =>
  activeGoals(goals).find(g => g.type === 'weekly-km')?.target ?? (profile.weeklyKmTarget || undefined);
