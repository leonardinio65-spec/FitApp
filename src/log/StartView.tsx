import { useState } from 'react';
import { Catalog } from '../training/catalog';
import { Draft } from '../training/draft';
import { Plan, Workout } from '../training/workout';
import { countWorkSets, formatDay, plural } from './format';
import { Button, PAGE } from './ui';

export function StartView({ workouts, plans, draft, today, catalog, onContinue, onRepeat, onPlan, onEmpty }: {
  workouts: Workout[];
  plans: Plan[];
  draft: Draft | null;
  today: string;
  catalog: Catalog;
  onContinue: () => void;
  onRepeat: (workout: Workout) => void;
  onPlan: (plan: Plan) => void;
  onEmpty: () => void;
}) {
  const [older, setOlder] = useState(false);
  const last = workouts[0];
  const exercises = new Set(last?.sets.map(s => s.exerciseId)).size;

  return (
    <main className={`${PAGE} gap-6 pt-7 pb-5`}>
      <h1 className="text-[2rem] leading-tight font-extrabold">Log training</h1>

      {draft && draft.exercises.length > 0 && (
        <button type="button" onClick={onContinue} className="flex flex-col gap-0.5 rounded-2xl border-2 border-main px-4 py-3.5 text-left">
          <span className="font-bold">Continue {draft.name.trim() || 'workout'}</span>
          <span className="text-sm text-dim">Not saved yet. Your sets are still here.</span>
        </button>
      )}

      {last ? (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-semibold text-dim">Repeat last training</h2>
          <button type="button" onClick={() => onRepeat(last)} className="flex flex-col gap-1 rounded-2xl bg-main px-4 py-[1.125rem] text-left text-on-main">
            <span className="text-2xl leading-tight font-extrabold">{last.name}</span>
            <span className="text-[0.9375rem] font-medium">
              {formatDay(last.date, today)}, {plural(exercises, 'exercise')}, {plural(countWorkSets(last), 'work set')}
            </span>
          </button>
          {workouts.length > 1 && (
            <Button look="link" className="self-start" aria-expanded={older} onClick={() => setOlder(!older)}>
              {older ? 'Hide older trainings' : 'Choose an older training'}
            </Button>
          )}
          {older && workouts.slice(1, 31).map(w => (
            <button type="button" key={w.id} onClick={() => onRepeat(w)}
              className="flex min-h-14 items-center justify-between gap-3 rounded-[0.875rem] bg-card px-4 py-2 text-left">
              <span className="min-w-0 font-semibold wrap-break-word">{w.name}</span>
              <span className="flex-none text-sm text-dim">{formatDay(w.date, today)}</span>
            </button>
          ))}
        </section>
      ) : (
        <div className="flex flex-col gap-3.5">
          <p className="text-lg">Your first workout starts from zero. Next time, you can repeat it and change only what was different.</p>
          <Button look="main" onClick={onEmpty}>Start from zero</Button>
        </div>
      )}

      <section className="flex flex-col gap-2.5">
        <h2 className="font-semibold text-dim">Use a plan</h2>
        {plans.length === 0
          ? <p className="rounded-2xl bg-card p-4 text-dim">No plans yet. A plan is a list of exercises you do often, such as Pull day.</p>
          : (
            <div className="divide-y divide-line rounded-2xl bg-card px-4">
              {plans.map(p => (
                <button type="button" key={p.id} onClick={() => onPlan(p)} className="flex min-h-[4.25rem] w-full flex-col justify-center gap-0.5 py-2.5 text-left">
                  <span className="font-bold">{p.name}</span>
                  <span className="text-sm text-dim">{p.items.map(i => catalog.nameOf(i.exerciseId)).join(', ')}</span>
                </button>
              ))}
            </div>
          )}
      </section>

      {last && <Button look="outline" className="flex-none" onClick={onEmpty}>Start from zero</Button>}
    </main>
  );
}
