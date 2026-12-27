import { FormEvent, useMemo, useRef, useState } from 'react';
import { AppActions, NOT_SAVED } from '../app/types';
import { useUnit } from '../app/unit';
import { ChartCard } from '../charts/ChartCard';
import { formatBodyWeight, formatDay, formatNumber } from '../log/format';
import { useMessage } from '../log/hooks';
import { AskDialog, Button, CARD, FIELD, Icon, Toast } from '../log/ui';
import { addDays, averageOn, WeightDay } from '../training/bodyWeight';
import { fromKg } from '../training/units';
import { confirmed } from '../training/storage';
import { useSaveWeight } from './useSaveWeight';

const FIRST_SHOWN = 5;

export function WeightSection({ weights, goal, today, actions }: { weights: WeightDay[]; /** The body weight the user wants to reach. */ goal?: number; today: string; actions: AppActions }) {
  const unit = useUnit();
  const show = (kg: number) => `${formatBodyWeight(kg, unit)} ${unit}`;
  const [typed, setTyped] = useState('');
  /** Empty means today, so a form that stays open overnight doesn't keep yesterday. */
  const [chosenDay, setChosenDay] = useState('');
  const [editing, setEditing] = useState('');
  const [deleting, setDeleting] = useState<WeightDay | null>(null);
  const [shown, setShown] = useState(FIRST_SHOWN);
  const [message, setMessage] = useMessage();
  const { save, saving, error, clearError, dialog } = useSaveWeight({ weights, today, actions, onMessage: setMessage });
  const input = useRef<HTMLInputElement>(null);

  const day = chosenDay || today;
  const last = weights.at(-1);
  const saved = weights.find(w => w.day === day);
  const now = last ? averageOn(weights, last.day) : null;
  const before = last ? averageOn(weights, addDays(last.day, -28)) : null;
  const change = now !== null && before !== null ? Math.round(fromKg(now - before, unit) * 10) / 10 : 0;
  const averages = useMemo(() => weights.map(w => ({ day: w.day, value: fromKg(averageOn(weights, w.day)!, unit) })), [weights, unit]);

  const reset = () => { setTyped(''); setChosenDay(''); setEditing(''); clearError(); };
  const submit = (e: FormEvent) => { e.preventDefault(); save(typed, day, reset, editing || undefined); };
  const remove = async (w: WeightDay) => {
    setDeleting(null);
    try {
      await confirmed(() => actions.deleteWeight(w.day));
      if (editing === w.day) reset();
      setMessage({ text: 'Weight deleted' });
    } catch {
      setMessage({ text: NOT_SAVED.replace('saved', 'deleted') });
    }
  };

  return (
    <>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <form noValidate onSubmit={submit} className={CARD}>
          <h2 className="text-lg font-bold">{editing ? `Edit ${formatDay(editing, today)}` : 'Add your weight'}</h2>
          <div className="grid grid-cols-[1fr_1.2fr] gap-2.5">
            <label className="flex min-w-0 flex-col gap-1.5 font-semibold">{unit}
              <input ref={input} inputMode="decimal" autoComplete="off" value={typed} placeholder={last ? `Last: ${formatBodyWeight(last.kg, unit)}` : unit === 'kg' ? '68.5' : '150.5'} aria-invalid={!!error}
                onChange={e => { setTyped(e.target.value); clearError(); }} className={`${FIELD} text-lg ${error ? 'border-danger!' : ''}`} />
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 font-semibold">Day
              <input type="date" max={today} value={day} onChange={e => { setChosenDay(e.target.value === today ? '' : e.target.value); clearError(); }} className={`${FIELD} min-w-0`} />
            </label>
          </div>
          {error && <p role="alert" className="text-[0.9375rem] font-semibold text-danger">{error}</p>}
          {saved && <p className="text-[0.9375rem]">Saved for this day: {show(saved.kg)}. Saving replaces it.</p>}
          <Button look="main" type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save change' : 'Save weight'}</Button>
          {editing && <Button look="outline" onClick={reset}>Cancel</Button>}
        </form>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ChartCard title="Body weight" unit={`${unit}, 7-day average`} target={goal && fromKg(goal, unit)} targetText={goal && `Goal ${show(goal)}`} value={now === null ? undefined : fromKg(now, unit)} average={averages}
            latest={change === 0 ? '' : `${formatNumber(Math.abs(change))} ${unit} ${change < 0 ? 'less' : 'more'} than 4 weeks ago`}
            points={weights.map(w => ({ day: w.day, value: fromKg(w.kg, unit), text: `${formatDay(w.day, today)}: ${show(w.kg)}` }))}
            single="First entry. The average line starts with your next days." empty="No weight yet. Enter the first one, best in the morning."
            info={{ plain: 'Dots are single days. The line smooths out water and food.', formula: 'Mean of the days you logged in the last 7 days', source: 'Missed days are left out, not guessed.' }} />
        </div>

        {weights.length > 0 && (
          <section className={`${CARD} gap-1!`}>
            <h2 className="text-lg font-bold">Days</h2>
            <ul>
              {[...weights].reverse().slice(0, shown).map(w => (
                <li key={w.day} className="flex min-h-13 items-center gap-2 border-t border-line">
                  <span className="flex-1 text-dim">{formatDay(w.day, today)}</span>
                  <span className="font-bold">{show(w.kg)}</span>
                  <Button look="link" className="px-2" aria-label={`Edit ${formatDay(w.day, today)}`}
                    onClick={() => { setEditing(w.day); setChosenDay(w.day); setTyped(formatBodyWeight(w.kg, unit)); clearError(); input.current?.focus(); }}>Edit</Button>
                  <Button look="icon" className="-mr-2.5 text-dim" aria-label={`Delete ${formatDay(w.day, today)}`} onClick={() => setDeleting(w)}><Icon name="bin" /></Button>
                </li>
              ))}
            </ul>
            {weights.length > shown && <Button look="link" className="self-start" onClick={() => setShown(shown + 20)}>Show older days</Button>}
          </section>
        )}
      </div>
      {message && <Toast text={message.text} />}
      {dialog}
      {deleting && (
        <AskDialog title={`Delete ${show(deleting.kg)}, ${formatDay(deleting.day, today)}?`} text="This can’t be undone." yes="Delete weight"
          onYes={() => remove(deleting)} onNo={() => setDeleting(null)} />
      )}
    </>
  );
}
