import { useMemo, useState } from 'react';
import { StrengthCharts } from '../exercises/ExercisePage';
import { Button, CARD, Choice, FIELD } from '../log/ui';
import { addDays } from '../training/bodyWeight';
import { recentExercises } from '../training/catalog';
import { daysOf } from '../training/results';
import type { SectionProps } from './ProgressScreen';

const RANGES = { '3 months': 91, '1 year': 365, All: Infinity };
type Range = keyof typeof RANGES;

export function StrengthSection({ data: { workouts }, catalog, today, onOpenExercise }: SectionProps) {
  const [picked, setPicked] = useState('');
  const [range, setRange] = useState<Range>('All');

  // The latest exercise is chosen first. Runs have their own section.
  const recent = useMemo(() => recentExercises(workouts, Infinity).flatMap(id => {
    const exercise = catalog.get(id);
    return exercise && exercise.load !== 'run' ? [exercise] : [];
  }), [workouts, catalog]);
  const exercise = recent.find(e => e.id === picked) ?? recent[0];
  const days = useMemo(() => (exercise ? daysOf(workouts, exercise.id) : []), [workouts, exercise]);
  const shown = range === 'All' ? days : days.filter(d => d.workout.date > addDays(today, -RANGES[range]));

  if (!exercise) {
    return <section className={CARD}><h2 className="text-lg font-bold">No exercises yet</h2><p className="text-dim">Log a training with weights or reps, and your charts appear here.</p></section>;
  }
  return (
    <>
      <label className="flex flex-col gap-2 font-semibold">Exercise
        <select value={exercise.id} onChange={e => setPicked(e.target.value)} className={`${FIELD} h-13! bg-card! text-lg`}>
          {[...recent].sort((a, b) => a.name.localeCompare(b.name)).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </label>
      <div role="group" aria-label="Time range" className="grid grid-cols-3 gap-1.5">
        {(Object.keys(RANGES) as Range[]).map(r => <Choice key={r} on={r === range} className="rounded-xl" onClick={() => setRange(r)}>{r}</Choice>)}
      </div>
      {exercise.load === 'assisted' ? <p className="rounded-2xl bg-card p-4 text-dim">Assisted sets have no chart, because the help changes the result.</p>
        : shown.length === 0 ? <p className="rounded-2xl bg-card p-4 text-dim">No results in this time. Choose a longer one.</p>
        : <div key={exercise.id + range} className="grid items-start gap-3.5 lg:grid-cols-2"><StrengthCharts days={shown} load={exercise.load} today={today} /></div>}
      <Button look="link" className="self-start" onClick={() => onOpenExercise(exercise.id)}>Open the page of this exercise</Button>
    </>
  );
}
