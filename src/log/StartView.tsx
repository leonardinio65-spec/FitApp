import { useState } from 'react';
import { Catalog } from '../training/catalog';
import { Draft } from '../training/draft';
import { Plan, Workout } from '../training/workout';
import { countWorkSets, formatDay, plural } from './format';
import { Button, PAGE, WIDE } from './ui';

/** Trainings and plans are rows of the same kind. */
const ROW = 'flex min-h-[4.25rem] w-full flex-col justify-center gap-0.5 py-2.5 text-left';

export function StartView({ workouts, plans, draft, today, catalog, onContinue, onRepeat, onPlan, onEmpty, onPlans, onLogOut }: {
  workouts: Workout[];
  plans: Plan[];
  draft: Draft | null;
  today: string;
  catalog: Catalog;
  onContinue: () => void;
  onRepeat: (workout: Workout) => void;
  onPlan: (plan: Plan) => void;
  onEmpty: () => void;
  onPlans: () => void;
  onLogOut?: () => void;
}) {
  const [older, setOlder] = useState(false);
  const last = workouts[0];

  return (
    <main className={`${PAGE} ${WIDE} gap-6 pt-7 pb-5`}>
      <h1 className="text-[2rem] leading-tight font-extrabold">Log training</h1>

      {draft && draft.exercises.length > 0 && (
        <button type="button" onClick={onContinue} className="flex flex-col gap-0.5 rounded-2xl border-2 border-main px-4 py-3.5 text-left">
          <span className="font-bold">Continue {draft.name.trim() || 'workout'}</span>
          <span className="text-sm text-dim">Not saved yet. Your sets are still here.</span>
        </button>
      )}

      <div className="flex flex-col gap-3.5">
        {!last && <p className="text-lg">Your first workout starts from zero. Next time, you can repeat it and change only what was different.</p>}
        <Button look="main" className="flex-none" onClick={onEmpty}>Start from zero</Button>
      </div>

      {last && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-semibold text-dim">Repeat last training</h2>
          <div className="divide-y divide-line rounded-2xl bg-card px-4">
            {(older ? workouts.slice(0, 31) : [last]).map(w => (
              <button type="button" key={w.id} onClick={() => onRepeat(w)} className={ROW}>
                <span className="font-bold wrap-break-word">{w.name}</span>
                <span className="text-sm text-dim">
                  {formatDay(w.date, today)}, {plural(new Set(w.sets.map(s => s.exerciseId)).size, 'exercise')}, {plural(countWorkSets(w), 'work set')}
                </span>
              </button>
            ))}
          </div>
          {workouts.length > 1 && (
            <Button look="link" className="self-start" aria-expanded={older} onClick={() => setOlder(!older)}>
              {older ? 'Hide older trainings' : 'Choose an older training'}
            </Button>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2.5">
        <h2 className="font-semibold text-dim">Use a plan</h2>
        {plans.length === 0
          ? <p className="rounded-2xl bg-card p-4 text-dim">No plans yet. A plan is a list of exercises you do often, such as Pull day.</p>
          : (
            <div className="divide-y divide-line rounded-2xl bg-card px-4">
              {plans.map(p => (
                <button type="button" key={p.id} onClick={() => onPlan(p)} className={ROW}>
                  <span className="font-bold">{p.name}</span>
                  <span className="text-sm text-dim">{p.items.map(i => catalog.nameOf(i.exerciseId)).join(', ')}</span>
                </button>
              ))}
            </div>
          )}
        <Button look="link" className="self-start" onClick={onPlans}>{plans.length === 0 ? 'Make a plan' : 'Manage plans'}</Button>
      </section>

      {onLogOut && <Button look="link" className="mt-auto self-start text-dim" onClick={onLogOut}>Log out</Button>}
    </main>
  );
}
