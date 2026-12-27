import { FormEvent, ReactNode, useState } from 'react';
import { plural } from '../log/format';
import { BackTo, BottomBar, Button, Choice, FIELD, PAGE, TITLE } from '../log/ui';
import { addDays } from '../training/bodyWeight';
import { changeMeasure, editGoal, exercisesFor, finishGoal, GoalForm, isSameMeasure } from '../training/goalForm';
import { GoalSource, progressOf, weeksUntil } from '../training/goals';
import { Goal } from '../training/workout';
import { describeChange, UNITS } from './goalText';

const TYPES: [Goal['type'], string][] = [
  ['reps', 'More reps in one set'],
  ['weight', 'More weight for a number of reps'],
  ['body-weight', 'A body weight'],
  ['weekly-km', 'Kilometres every week'],
  ['run-time', 'A time for a distance'],
];
const DISTANCES = ['5', '10'];

export function GoalFormPage({ form, goals, source, today, saving, onChange, onSave, onBack }: {
  form: GoalForm;
  goals: Goal[];
  source: GoalSource;
  today: string;
  saving: boolean;
  onChange: (form: GoalForm) => void;
  onSave: (goal: Goal) => void;
  onBack: () => void;
}) {
  const [tried, setTried] = useState(false);
  const { type } = form;
  const { goal, error } = finishGoal(form, goals, today);
  const saved = goals.find(g => g.id === form.id);
  const continues = isSameMeasure(form, saved);
  const set = (change: Partial<GoalForm>) => { setTried(false); onChange({ ...form, ...change }); };
  const measure = (change: Partial<GoalForm>) => { 
    setTried(false);
    const next = changeMeasure(form, change, source);
    // Back to what was saved, so its own start counts again.
    onChange(saved && isSameMeasure(next, saved) ? { ...next, start: editGoal(saved).start } : next);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (goal) onSave(goal);
    else setTried(true);
  };

  const inUnit = type === 'run-time' ? ', minutes' : type ? `, in ${UNITS[type]}` : '';
  const hint = continues ? 'Your progress is counted from the start.'
    : changeMeasure(form, {}, source).start === '' ? 'You have no result for this yet, so enter where you are now.'
    : `Filled in from your ${type === 'body-weight' ? '7-day average' : 'best result'}. You can change it.`;
  const perWeek = goal && goal.type !== 'weekly-km' ? progressOf(goal, source, today).perWeek : null;

  const field = (label: string, control: ReactNode) => <label className="flex min-w-0 flex-col gap-2 font-semibold">{label}{control}</label>;
  const number = (key: 'reps' | 'start' | 'target', whole = false) => (
    <input inputMode={type === 'run-time' ? 'text' : whole ? 'numeric' : 'decimal'} autoComplete="off" value={form[key]} className={`${FIELD} h-13! text-lg`}
      placeholder={type === 'run-time' && key === 'target' ? `${form.distanceKm === '5' ? '25' : '55'}:00` : undefined}
      onChange={e => (key === 'reps' ? measure({ reps: e.target.value }) : set({ [key]: e.target.value }))} />
  );

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <main className={`${PAGE} mx-auto w-full max-w-[38.75rem] gap-[1.125rem] pt-5 pb-6`}>
        <BackTo label={form.id ? 'Goal' : 'Goals'} onClick={onBack} />
        <h1 className={TITLE}>{form.id ? 'Edit goal' : 'New goal'}</h1>
        <div role="group" aria-label="What do you want to reach?" className="flex flex-col gap-2">
          <span className="font-semibold">What do you want to reach?</span>
          {TYPES.map(([id, name]) => <Choice key={id} on={type === id} className="h-12! rounded-xl px-3.5 text-left" onClick={() => type !== id && measure({ type: id })}>{name}</Choice>)}
        </div>
        {(type === 'reps' || type === 'weight') && field('Exercise', (
          <select value={form.exerciseId} onChange={e => measure({ exerciseId: e.target.value })} className={`${FIELD} h-13! text-lg`}>
            {exercisesFor(type, source.catalog, source.workouts, form.exerciseId).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        ))}
        {type === 'weight' && field('For how many reps', number('reps', true))}
        {type === 'run-time' && field('Distance', (
          <select value={form.distanceKm} onChange={e => measure({ distanceKm: e.target.value })} className={`${FIELD} h-13! text-lg`}>
            {[...new Set([...DISTANCES, form.distanceKm])].map(km => <option key={km} value={km}>{km} km</option>)}
          </select>
        ))}
        {type === 'weekly-km' && (
          <>
            {field('Kilometres per week', number('target'))}
            <p className="text-[0.9375rem] text-dim">Starts again every Monday, so it has no end date.</p>
          </>
        )}
        {type && type !== 'weekly-km' && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              {field(`${continues ? 'Start' : 'Now'}${inUnit}`, number('start', type === 'reps'))}
              {field(`Target${inUnit}`, number('target', type === 'reps'))}
            </div>
            <p className="text-[0.9375rem] text-dim">{hint}</p>
            {field('Until', <input type="date" min={addDays(today, 1)} value={form.endDate} onChange={e => set({ endDate: e.target.value })} className={`${FIELD} h-13! min-w-0`} />)}
          </>
        )}
        {perWeek !== null && goal && 'endDate' in goal && (
          <p className="font-semibold">{form.id ? 'From today, that is' : 'That is'} about {describeChange(goal.type, perWeek)} per week for {plural(weeksUntil(goal.endDate, today), 'week')}.</p>
        )}
      </main>
      <BottomBar>
        {tried && error && <p role="alert" className="pb-2.5 font-semibold text-danger">{error}</p>}
        <Button look="main" type="submit" disabled={saving} className={goal ? '' : 'opacity-60'}>{saving ? 'Saving…' : 'Save goal'}</Button>
      </BottomBar>
    </form>
  );
}
