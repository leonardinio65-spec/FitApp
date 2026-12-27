import { parseNumber } from '../training/draft';
import type { DraftSet, NumberField } from '../training/draft';
import { LoadType } from '../training/exerciseLibrary';
import { NewRecord } from '../training/records';
import { LoggedSet, Workout } from '../training/workout';

/** The two main fields of a set, for each way of counting the load. */
export function fieldsOf(load: LoadType | undefined): { a: NumberField; b: NumberField; labelA: string; labelB: string } {
  if (load === 'run') return { a: 'distanceKm', b: 'minutes', labelA: 'km', labelB: 'Minutes' };
  if (load === 'time') return { a: 'weight', b: 'seconds', labelA: '+ kg added', labelB: 'Seconds' };
  const labelA = {
    total: 'kg total', 'per-hand': 'kg per hand', machine: 'kg machine', added: '+ kg added', assisted: 'kg of help',
  }[load ?? 'added'];
  return { a: 'weight', b: 'reps', labelA, labelB: 'Reps' };
}

type AnySet = LoggedSet | DraftSet;

const value = (set: AnySet, field: NumberField) => {
  const raw = set[field];
  return raw === undefined ? '' : String(raw).trim().replace(',', '.');
};

/** One line for a closed exercise or for "Last time", such as "3 × 8 × 60 kg + 1 warm-up". */
export function describeSets(load: LoadType | undefined, sets: AnySet[]): string {
  const { a, b } = fieldsOf(load);
  // Timed sets from the old app only have reps.
  const amount = (s: AnySet) => value(s, b) || (load === 'time' ? value(s, 'reps') : '');
  const work = sets.filter(s => s.setType !== 'Warm-up');
  const warmUps = sets.length - work.length;
  if (work.length === 0) return warmUps ? `${warmUps} warm-up only` : 'No sets';
  if (work.every(s => !value(s, a) && !amount(s))) return `${work.length} empty ${work.length === 1 ? 'set' : 'sets'}`;

  const weight = (s: AnySet) => {
    if (!(Number(value(s, a)) > 0)) return '';
    const plus = load === 'added' || load === 'time' ? '+' : '';
    return ` × ${plus}${value(s, a)} kg${load === 'assisted' ? ' help' : ''}`;
  };
  const same = (get: (s: AnySet) => string) => work.every(s => get(s) === get(work[0]));
  const unit = load === 'time' ? ' sec' : ' reps';

  let text: string;
  if (load === 'run') {
    text = work.map(s => `${value(s, a) || '?'} km${value(s, b) ? ` in ${value(s, b)} min` : ', time missing'}`).join(', ');
  } else if (same(weight) && same(amount)) {
    text = `${work.length} × ${amount(work[0]) || '?'}${weight(work[0]) || unit}`;
  } else if (same(weight)) {
    text = `${work.map(s => amount(s) || '?').join(', ')}${unit}${weight(work[0])}`;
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

export function describeRecord(r: NewRecord): { now: string; before: string } {
  switch (r.kind) {
    case 'weight': return { now: `${r.now} kg`, before: `Your heaviest before was ${r.before} kg` };
    case 'reps-at-weight': return { now: `${r.now} reps with ${r.weight} kg`, before: `Your best before was ${r.before} reps` };
    case 'estimated-max': return { now: `estimated maximum ${r.now} kg`, before: `The estimate before was ${r.before} kg` };
    case 'reps': return { now: `${r.now} reps in one set`, before: `Your best before was ${r.before}` };
    case 'added-weight': return {
      now: `${r.now} kg added`, before: r.before ? `Your most before was ${r.before} kg` : 'Your first set with added weight',
    };
    case 'time': return { now: `${r.now} seconds`, before: `Your longest before was ${r.before} seconds` };
  }
}
