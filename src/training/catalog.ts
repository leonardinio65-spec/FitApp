import { EXERCISE_LIBRARY, LibraryExercise, normaliseName } from './exerciseLibrary';
import { CustomExercise, Workout } from './workout';

export type CatalogExercise = Omit<LibraryExercise, 'aliases'> & { aliases?: string[] };

/** Library and own exercises together. Hidden ones are still found by id, so history keeps its names. */
export function buildCatalog(custom: CustomExercise[] = [], hidden: string[] = []) {
  const all: CatalogExercise[] = [...EXERCISE_LIBRARY, ...custom];
  const byId = new Map(all.map(e => [e.id, e]));
  const away = new Set([...hidden, ...custom.filter(e => e.archived).map(e => e.id)]);
  return {
    all,
    isHidden: (id: string) => away.has(id),
    get: (id: string) => byId.get(id),
    nameOf: (id: string) => byId.get(id)?.name ?? 'Deleted exercise',
    loadOf: (id: string) => byId.get(id)?.load,
    visible: all.filter(e => !away.has(e.id)),
  };
}
export type Catalog = ReturnType<typeof buildCatalog>;

/** The exercise that already has this name, or one so close that it means the same. */
export function findByName(catalog: Catalog, name: string, exceptId?: string) {
  const wanted = normaliseName(name);
  return wanted === '' ? undefined
    : catalog.all.find(e => e.id !== exceptId && [e.name, ...(e.aliases ?? [])].some(n => normaliseName(n) === wanted));
}

const plain = (text: string) => text.toLowerCase().replace(/[\s\-]+/g, '');

/** Ignores capitals, spaces, hyphens and plurals, and knows other names: "pullups" finds Pull-up. */
export function searchExercises(list: CatalogExercise[], query: string, group: CatalogExercise['group'] | 'All') {
  const typed = plain(query);
  const normalised = normaliseName(query);
  return list.filter(e =>
    (group === 'All' || e.group === group) &&
    [e.name, ...(e.aliases ?? [])].some(n => plain(n).includes(typed) || (normalised !== '' && normaliseName(n).includes(normalised))));
}

/** Exercise ids from the newest workouts first. `workouts` is sorted newest first. */
export const recentExercises = (workouts: Workout[], count: number) =>
  [...new Set(workouts.flatMap(w => w.sets.map(s => s.exerciseId)))].slice(0, count);
