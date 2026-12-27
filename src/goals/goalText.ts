import { formatBodyWeight, formatMinutes, formatNumber } from '../log/format';
import type { Catalog } from '../training/catalog';
import { fromKg, showWeight, Unit } from '../training/units';
import { Goal } from '../training/workout';

const isWeight = (type: Goal['type']) => type === 'weight' || type === 'body-weight';

/** `unit` is the user's unit for weights. */
export const unitOf = (type: Goal['type'], unit: Unit) =>
  (isWeight(type) ? unit : { reps: 'reps', 'run-time': 'min', 'weekly-km': 'km' }[type as 'reps']);

export function showValue(type: Goal['type'], value: number, unit: Unit) {
  if (type === 'run-time') return formatMinutes(value);
  if (type === 'weight') return showWeight(value, unit);
  return type === 'body-weight' ? formatBodyWeight(value, unit) : formatNumber(value);
}

export const withUnit = (type: Goal['type'], value: number, unit: Unit) => `${showValue(type, value, unit)} ${unitOf(type, unit)}`;

/** A change that rounds to nothing is still a change. */
export function describeChange(type: Goal['type'], value: number, unit: Unit) {
  if (type === 'run-time') return `${formatMinutes(value)} min`;
  const change = isWeight(type) ? fromKg(value, unit) : value;
  return `${change < 0.05 ? 'less than 0.1' : formatNumber(change)} ${unitOf(type, unit)}`;
}

function manyOf(name: string) {
  const lower = name.toLowerCase();
  return lower.endsWith('s') ? lower : `${lower}${/(ch|sh|x)$/.test(lower) ? 'es' : 's'}`;
}

export function titleOf(goal: Goal, catalog: Catalog, unit: Unit): string {
  const target = showValue(goal.type, goal.target, unit);
  switch (goal.type) {
    case 'reps': return `${target} ${manyOf(catalog.nameOf(goal.exerciseId))} in one set`;
    case 'weight': return `${catalog.nameOf(goal.exerciseId)}, ${target} ${unit} × ${goal.reps}`;
    case 'body-weight': return `Body weight ${target} ${unit}`;
    case 'run-time': return `${goal.distanceKm} km in ${target}`;
    case 'weekly-km': return `${target} km every week`;
  }
}
