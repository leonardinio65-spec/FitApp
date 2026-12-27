import type { DraftSet, NumberField } from '../training/draft';
import { LoadType } from '../training/exerciseLibrary';
import { NewRecord } from '../training/records';
import { fromKg, parseNumber, showWeight, Unit } from '../training/units';
import { LoggedSet, Workout } from '../training/workout';

/** The two main fields of a set, for each way of counting the load. */
export function fieldsOf(load: LoadType | undefined, unit: Unit): { a: NumberField; b: NumberField; labelA: string; labelB: string } {
  if (load === 'run') return { a: 'distanceKm', b: 'minutes', labelA: 'km', labelB: 'Minutes' };
  if (load === 'time') return { a: 'weight', b: 'seconds', labelA: `+ ${unit} added`, labelB: 'Seconds' };
  const labelA = {
    total: `${unit} total`, 'per-hand': `${unit} per hand`, machine: `${unit} machine`, added: `+ ${unit} added`, assisted: `${unit} of help`,
  }[load ?? 'added'];
  return { a: 'weight', b: 'reps', labelA, labelB: 'Reps' };
}

type AnySet = LoggedSet | DraftSet;

/** Saved weights are numbers in kg. Typed ones are text and already in the user's unit. */
const value = (set: AnySet, field: NumberField, unit: Unit) => {
  const raw = set[field];
  if (field === 'weight' && typeof raw === 'number') return showWeight(raw, unit);
  return raw === undefined ? '' : String(raw).trim().replace(',', '.');
};

/** One line for a closed exercise or for "Last time", such as "3 × 8 × 60 kg + 1 warm-up". */
export function describeSets(load: LoadType | undefined, sets: AnySet[], unit: Unit): string {
  const { a, b } = fieldsOf(load, unit);
  // Timed sets from the old app only have reps.
  const amount = (s: AnySet) => value(s, b, unit) || (load === 'time' ? value(s, 'reps', unit) : '');
  const work = sets.filter(s => s.setType !== 'Warm-up');
  const warmUps = sets.length - work.length;
  if (work.length === 0) return warmUps ? `${warmUps} warm-up only` : 'No sets';
  if (work.every(s => !value(s, a, unit) && !amount(s))) return `${work.length} empty ${work.length === 1 ? 'set' : 'sets'}`;

  const weight = (s: AnySet) => {
    if (!(Number(value(s, a, unit)) > 0)) return '';
    const plus = load === 'added' || load === 'time' ? '+' : '';
    return ` × ${plus}${value(s, a, unit)} ${unit}${load === 'assisted' ? ' help' : ''}`;
  };
  const same = (get: (s: AnySet) => string) => work.every(s => get(s) === get(work[0]));
  const amountUnit = load === 'time' ? ' sec' : ' reps';

  let text: string;
  if (load === 'run') {
    text = work.map(s => `${value(s, a, unit) || '?'} km${value(s, b, unit) ? ` in ${value(s, b, unit)} min` : ', time missing'}`).join(', ');
  } else if (same(weight) && same(amount)) {
    text = `${work.length} × ${amount(work[0]) || '?'}${weight(work[0]) || amountUnit}`;
  } else if (same(weight)) {
    text = `${work.map(s => amount(s) || '?').join(', ')}${amountUnit}${weight(work[0])}`;
  } else {
    text = work.map(s => `${amount(s) || '?'}${weight(s)}`).join(', ');
  }
  return text + (warmUps ? ` + ${warmUps} warm-up` : '');
}

/** True when both are filled in and differ as numbers, so "60" and "60,0" are equal. */
export const isChanged = (typed: string, before: number | undefined) =>
  before !== undefined && typed.trim() !== '' && parseNumber(typed) !== before;

/** 36.5 minutes as "36:30". */
export function formatMinutes(minutes: number) {
  const seconds = Math.round(minutes * 60);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const formatPace = (minutes: number, km: number) => formatMinutes(minutes / km);

/** At most one decimal, without a needless ".0". */
export const formatNumber = (n: number) => String(Math.round(n * 10) / 10);

/** Body weight in the user's unit, with at most one decimal. */
export const formatBodyWeight = (kg: number, unit: Unit) => formatNumber(fromKg(kg, unit));

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The user's own calendar day, not the UTC day. */
export const dayOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dayBefore(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** "Wed 23 Dec", with the year when it isn't this year. */
export function formatDay(day: string, today: string) {
  const d = new Date(`${day}T00:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
  const year = day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`;
  return `${part({ weekday: 'short' })} ${d.getUTCDate()} ${part({ month: 'short' }).slice(0, 3)}${year}`;
}

/** "23 Dec" */
export const formatShortDay = (day: string) => formatDay(day, day).slice(4);

/** "21 Feb 2027" */
export const formatLongDay = (day: string) => `${formatShortDay(day)} ${day.slice(0, 4)}`;

export const countWorkSets = (workout: Workout) => workout.sets.filter(s => s.setType !== 'Warm-up').length;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function describeRecord(r: NewRecord, unit: Unit): { now: string; before: string } {
  const kg = (value: number) => `${showWeight(value, unit)} ${unit}`;
  switch (r.kind) {
    case 'weight': return { now: kg(r.now), before: `Your heaviest before was ${kg(r.before)}` };
    case 'reps-at-weight': return { now: `${r.now} reps with ${kg(r.weight!)}`, before: `Your best before was ${r.before} reps` };
    case 'estimated-max': return { now: `estimated maximum ${kg(r.now)}`, before: `The estimate before was ${kg(r.before)}` };
    case 'reps': return { now: `${r.now} reps in one set`, before: `Your best before was ${r.before}` };
    case 'added-weight': return {
      now: `${kg(r.now)} added`, before: r.before ? `Your most before was ${kg(r.before)}` : 'Your first set with added weight',
    };
    case 'time': return { now: `${r.now} seconds`, before: `Your longest before was ${r.before} seconds` };
  }
}
