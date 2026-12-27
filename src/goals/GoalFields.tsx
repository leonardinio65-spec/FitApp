import { ReactNode } from 'react';
import { plural } from '../log/format';
import { FIELD } from '../log/ui';
import { addDays } from '../training/bodyWeight';
import { changeMeasure, editGoal, exercisesFor, finishGoal, GoalForm, isSameMeasure } from '../training/goalForm';
import { GoalSource, progressOf, weeksUntil } from '../training/goals';
import { Goal } from '../training/workout';
import { describeChange, unitOf } from './goalText';

const DISTANCES = ['5', '10'];

/** Another type or exercise fills in the start again. */
export function withMeasure(form: GoalForm, change: Partial<GoalForm>, goals: Goal[], source: GoalSource): GoalForm {
  const saved = goals.find(g => g.id === form.id);
  const next = changeMeasure(form, change, source);
  // Back to what was saved, so its own start counts again.
  return saved && isSameMeasure(next, saved) ? { ...next, start: editGoal(saved, form.unit).start, startKg: editGoal(saved, form.unit).startKg } : next;
}

/** The fields that belong to the chosen type of goal. The goal form and the first setup share them. */
export function GoalFields({ form, goals, source, today, onChange }: {
  form: GoalForm;
  goals: Goal[];
  source: GoalSource;
  today: string;
  onChange: (form: GoalForm) => void;
}) {
  const { type } = form;
  const { goal } = finishGoal(form, goals, today);
  const continues = isSameMeasure(form, goals.find(g => g.id === form.id));
  const set = (change: Partial<GoalForm>) => onChange({ ...form, ...change });
  const measure = (change: Partial<GoalForm>) => onChange(withMeasure(form, change, goals, source));

  const inUnit = type === 'run-time' ? ', minutes' : type ? `, in ${unitOf(type, form.unit)}` : '';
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

  if (!type) return null;
  if (type === 'weekly-km') {
    return (
      <>
        {field('Kilometres per week', number('target'))}
        <p className="text-[0.9375rem] text-dim">Starts again every Monday, so it has no end date.</p>
      </>
    );
  }
  return (
    <>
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
      <div className="grid grid-cols-2 gap-2.5">
        {field(`${continues ? 'Start' : 'Now'}${inUnit}`, number('start', type === 'reps'))}
        {field(`Target${inUnit}`, number('target', type === 'reps'))}
      </div>
      <p className="text-[0.9375rem] text-dim">{hint}</p>
      {field('Until', <input type="date" min={addDays(today, 1)} value={form.endDate} onChange={e => set({ endDate: e.target.value })} className={`${FIELD} h-13! min-w-0`} />)}
      {perWeek !== null && goal && 'endDate' in goal && (
        <p className="font-semibold">{form.id ? 'From today, that is' : 'That is'} about {describeChange(goal.type, perWeek, form.unit)} per week for {plural(weeksUntil(goal.endDate, today), 'week')}.</p>
      )}
    </>
  );
}
