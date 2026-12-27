import { formatMinutes, formatNumber } from '../log/format';
import type { Catalog } from '../training/catalog';
import { Goal } from '../training/workout';

export const UNITS: Record<Goal['type'], string> = { reps: 'reps', weight: 'kg', 'body-weight': 'kg', 'run-time': 'min', 'weekly-km': 'km' };

/** Lifted weights keep two decimals, because plates of 1.25 kg make numbers such as 61.25. */
export function showValue(type: Goal['type'], value: number) {
  if (type === 'run-time') return formatMinutes(value);
  return type === 'weight' ? String(Math.round(value * 100) / 100) : formatNumber(value);
}

export const withUnit = (type: Goal['type'], value: number) => `${showValue(type, value)} ${UNITS[type]}`;

/** A change that rounds to nothing is still a change. */
export const describeChange = (type: Goal['type'], value: number) =>
  (type !== 'run-time' && value < 0.05 ? `less than 0.1 ${UNITS[type]}` : `${type === 'run-time' ? formatMinutes(value) : formatNumber(value)} ${UNITS[type]}`);

function manyOf(name: string) {
  const lower = name.toLowerCase();
  return lower.endsWith('s') ? lower : `${lower}${/(ch|sh|x)$/.test(lower) ? 'es' : 's'}`;
}

export function titleOf(goal: Goal, catalog: Catalog): string {
  const target = showValue(goal.type, goal.target);
  switch (goal.type) {
    case 'reps': return `${target} ${manyOf(catalog.nameOf(goal.exerciseId))} in one set`;
    case 'weight': return `${catalog.nameOf(goal.exerciseId)}, ${target} kg × ${goal.reps}`;
    case 'body-weight': return `Body weight ${target} kg`;
    case 'run-time': return `${goal.distanceKm} km in ${target}`;
    case 'weekly-km': return `${target} km every week`;
  }
}
