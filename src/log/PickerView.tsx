import { useState } from 'react';
import { useUnit } from '../app/unit';
import { MuscleGroup } from '../types';
import { Catalog, CatalogExercise, recentExercises, searchExercises } from '../training/catalog';
import { lastSetsOf } from '../training/draft';
import { Workout } from '../training/workout';
import { describeSets } from './format';
import { Button, Choice, FIELD, PAGE } from './ui';

export const GROUPS: MuscleGroup[] = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio'];

export function PickerView({ catalog, workouts, usedIds, date, onPick, onCancel, onNewExercise }: {
  catalog: Catalog;
  workouts: Workout[];
  usedIds: string[];
  date: string;
  onPick: (exerciseId: string) => void;
  onCancel: () => void;
  onNewExercise: () => void;
}) {
  const unit = useUnit();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'All'>('All');

  const found = searchExercises(catalog.visible, query, group);
  const recentIds = recentExercises(workouts, 6);
  const recent = recentIds.flatMap(id => found.find(e => e.id === id) ?? []);
  const rest = found.filter(e => !recentIds.includes(e.id));

  const row = (e: CatalogExercise) => {
    const last = lastSetsOf(workouts, e.id, date).filter(s => s.setType !== 'Warm-up');
    return (
      <li key={e.id}>
        <button type="button" onClick={() => onPick(e.id)} className="flex min-h-16 w-full items-center gap-3 border-b border-line py-2 text-left">
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="font-bold">{e.name}</span>
            <span className="text-sm text-dim">{usedIds.includes(e.id) && 'Already in this workout. '}{e.main.join(', ') || 'Distance and time'}</span>
          </span>
          <span className="max-w-[45%] text-right text-sm text-dim">{last.length > 0 ? describeSets(e.load, last, unit) : 'Not done yet'}</span>
        </button>
      </li>
    );
  };

  return (
    <>
      <header className="flex flex-col gap-2.5 px-4 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[1.625rem] font-extrabold">Add exercise</h1>
          <Button look="text" onClick={onCancel}>Cancel</Button>
        </div>
        <input type="search" aria-label="Search exercises" placeholder="Search, for example row" value={query} onChange={e => setQuery(e.target.value)} className={`${FIELD} bg-card!`} />
        <div role="group" aria-label="Muscle group" className="flex flex-wrap gap-1.5">
          {(['All', ...GROUPS] as const).map(g => <Choice key={g} on={g === group} className="rounded-full px-3 text-sm" onClick={() => setGroup(g)}>{g}</Choice>)}
        </div>
      </header>
      <main className={`${PAGE} pb-6`}>
        {recent.length > 0 && <><h2 className="mt-3.5 mb-0.5 font-semibold text-dim">Recent</h2><ul>{recent.map(row)}</ul></>}
        {rest.length > 0 && <>{recent.length > 0 && <h2 className="mt-3.5 mb-0.5 font-semibold text-dim">All exercises</h2>}<ul>{rest.map(row)}</ul></>}
        {found.length === 0 && (
          <div role="status" className="flex flex-col gap-3.5 py-8">
            <span className="text-xl font-bold">No exercise with this name</span>
            <span className="text-dim">Check the spelling, or look in another muscle group.</span>
            <Button look="outline" onClick={onNewExercise}>Create your own exercise</Button>
          </div>
        )}
      </main>
    </>
  );
}
