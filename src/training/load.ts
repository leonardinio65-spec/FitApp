import { addDays } from './bodyWeight';
import { mondayOf } from './summary';
import { byNewest, Workout } from './workout';

/** Overall hardness × minutes. Null when one of the two is missing, because then there is nothing to calculate. */
export const trainingLoad = ({ hardness, durationMin }: Workout): number | null =>
  hardness !== undefined && durationMin ? hardness * durationMin : null;

export interface LoadWeek {
  monday: string;
  load: number;
  /** Workouts that count, and those without hardness or minutes, which are left out. */
  counted: number;
  missing: number;
}

/** The last weeks, oldest first. The last one is the running week. */
export function loadWeeks(workouts: Workout[], today: string, count: number): LoadWeek[] {
  const thisMonday = mondayOf(today);
  return Array.from({ length: count }, (_, i) => {
    const monday = addDays(thisMonday, -7 * (count - 1 - i));
    const sunday = addDays(monday, 6);
    const loads = workouts.filter(w => w.date >= monday && w.date <= sunday).map(trainingLoad);
    const known = loads.filter(load => load !== null);
    return { monday, load: known.reduce((sum, load) => sum + load, 0), counted: known.length, missing: loads.length - known.length };
  });
}

const USUAL_WEEKS = 4;

/**
 * The average of the 4 finished weeks before this one, counting rest weeks as 0.
 * Null when a workout in them has no load, or when the first training was later: the average would be too low.
 */
export function usualLoad(workouts: Workout[], today: string): number | null {
  const weeks = loadWeeks(workouts, today, USUAL_WEEKS + 1).slice(0, USUAL_WEEKS);
  const first = [...workouts].sort(byNewest).at(-1);
  if (!first || mondayOf(first.date) > weeks[0].monday || weeks.some(w => w.missing > 0)) return null;
  return weeks.reduce((sum, w) => sum + w.load, 0) / USUAL_WEEKS || null;
}
