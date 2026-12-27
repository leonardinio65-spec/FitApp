import { v4 as uuidv4 } from 'uuid';
import { SetType } from '../types';
import { Catalog, findByName } from './catalog';
import { LoadType, Muscle, MUSCLES } from './exerciseLibrary';
import { CustomExercise, Plan, PlannedSet, RunType, withoutUndefined } from './workout';

/*
 * A plan travels inside its link, after the "#". That part of a link is never sent to a server, so nothing is stored anywhere.
 * Weights stay out: they are personal, and an empty weight is filled in from the friend's own last training.
 */

const MARK = '#plan=';
const VERSION = 1;
const SET_TYPES: SetType[] = ['Warm-up', 'Work', 'Failure'];
const RUN_TYPES: RunType[] = ['Easy', 'Long', 'Interval', 'Tempo'];
const LOADS: LoadType[] = ['total', 'per-hand', 'machine', 'added', 'assisted', 'time', 'run'];
const GROUPS: CustomExercise['group'][] = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio'];
const MAX_LINK = 20_000;
const MAX_ITEMS = 100;
const MAX_SETS = 100;

export type SharedExercise = Omit<CustomExercise, 'id' | 'archived'>;
export interface SharedPlan {
  name: string;
  /** Own exercises have a number: their place in `own`. */
  items: { exercise: string | number; sets: PlannedSet[] }[];
  own: SharedExercise[];
}

const toBase64 = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromBase64 = (text: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));

export function linkOf(plan: Plan, catalog: Catalog, own: CustomExercise[], page: string): string {
  const used = own.filter(e => plan.items.some(i => i.exerciseId === e.id));
  const items = plan.items.filter(i => catalog.get(i.exerciseId)).map(({ exerciseId, sets }) => {
    const place = used.findIndex(e => e.id === exerciseId);
    return [place < 0 ? exerciseId : place, sets.map(({ weight, ...set }) => set)];
  });
  const exercises = used.map(({ id, archived, ...e }) => e);
  return page + MARK + toBase64(JSON.stringify([VERSION, plan.name, items, exercises]));
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '' && value.length <= 100;
const amount = (value: unknown, max: number) => (typeof value === 'number' && value > 0 && value <= max ? value : undefined);

/** Anyone can write a link, so only known values are taken over. Null when it isn't a plan. */
export function readLink(hash: string, catalog: Catalog): SharedPlan | null {
  if (!hash.startsWith(MARK) || hash.length > MAX_LINK) return null;
  try {
    const [version, name, items, own] = JSON.parse(fromBase64(hash.slice(MARK.length)));
    if (version !== VERSION || !isText(name) || !Array.isArray(items) || !Array.isArray(own)) return null;
    if (items.length === 0 || items.length > MAX_ITEMS || own.length > MAX_ITEMS) return null;

    const muscles = (value: unknown): Muscle[] => (Array.isArray(value) ? MUSCLES.filter(m => value.includes(m)) : []);
    const exercises = own.map((e): SharedExercise => {
      const main = muscles(e.main);
      if (!isText(e.name) || !GROUPS.includes(e.group) || !LOADS.includes(e.load) || (main.length === 0 && e.load !== 'run')) throw new Error('Not an exercise');
      return { name: e.name.trim(), group: e.group, load: e.load, main, helpers: muscles(e.helpers).filter(m => !main.includes(m)) };
    });
    return {
      name: name.trim(),
      own: exercises,
      items: items.map(([exercise, sets]) => {
        const exists = typeof exercise === 'number' ? !!exercises[exercise] : typeof exercise === 'string' && !!catalog.get(exercise);
        if (!exists || !Array.isArray(sets) || sets.length > MAX_SETS) throw new Error('Not a plan');
        return {
          exercise,
          sets: sets.map((s): PlannedSet => withoutUndefined({
            setType: SET_TYPES.includes(s.setType) ? s.setType : 'Work',
            reps: Number.isInteger(s.reps) ? amount(s.reps, 1000) : undefined, seconds: amount(s.seconds, 86_400), distanceKm: amount(s.distanceKm, 1000),
            runType: RUN_TYPES.includes(s.runType) ? s.runType : undefined,
          })),
        };
      }),
    };
  } catch {
    return null;
  }
}

/** Turns a shared plan into an own one. An own exercise with the same name and load type is used again, otherwise it is new. */
export function acceptPlan(shared: SharedPlan, catalog: Catalog): { plan: Plan; exercises: CustomExercise[] } {
  const exercises: CustomExercise[] = [];
  const ids = shared.own.map(e => {
    const same = findByName(catalog, e.name);
    if (same?.load === e.load) return same.id;
    const id = uuidv4();
    exercises.push({ ...e, id });
    return id;
  });
  const items = shared.items.map(({ exercise, sets }) => ({ exerciseId: typeof exercise === 'number' ? ids[exercise] : exercise, sets }));
  return { plan: { id: uuidv4(), name: shared.name, items }, exercises };
}
