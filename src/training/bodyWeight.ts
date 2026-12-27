import { parseNumber, toKg, Unit } from './units';

/** One weight per calendar day, always kg. Lists are sorted oldest first. */
export interface WeightDay { day: string; kg: number }

const DAY_MS = 86_400_000;
export const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
export const addDays = (day: string, count: number) => new Date((dayNumber(day) + count) * DAY_MS).toISOString().slice(0, 10);

export const WEIGHT_ERROR: Record<Unit, string> = { kg: 'Enter a weight from 20 to 400 kg, such as 68.5', lb: 'Enter a weight from 45 to 880 lb, such as 150.5' };

/** The typed weight in kg, or null when it can't be a body weight. */
export function parseBodyWeight(typed: string, unit: Unit): number | null {
  const kg = toKg(Math.round(parseNumber(typed) * 10) / 10, unit);
  return kg >= 20 && kg <= 400 ? kg : null;
}

/** Mean of the days logged in the 7 days that end with `day`. Missing days are left out, not guessed. */
export function averageOn(weights: WeightDay[], day: string): number | null {
  const from = addDays(day, -6);
  const week = weights.filter(w => w.day >= from && w.day <= day);
  return week.length > 0 ? week.reduce((sum, w) => sum + w.kg, 0) / week.length : null;
}

/** The closest other day within a week, when it differs by more than 5 kg. That is often a typing mistake. */
export function bigJump(weights: WeightDay[], day: string, kg: number): WeightDay | null {
  const distance = (w: WeightDay) => Math.abs(dayNumber(w.day) - dayNumber(day));
  const [nearest] = weights.filter(w => w.day !== day && distance(w) <= 7).sort((a, b) => distance(a) - distance(b));
  return nearest && Math.abs(nearest.kg - kg) > 5 ? nearest : null;
}
