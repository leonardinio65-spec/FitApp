import { FormEvent, ReactNode, useMemo, useState } from 'react';
import { AppActions, AppData } from '../app/types';
import { useUnit } from '../app/unit';
import { GoalNumbers, summaryOf } from '../goals/GoalParts';
import { describeRecord, formatBodyWeight, formatDay, formatNumber } from '../log/format';
import { useMessage } from '../log/hooks';
import { Button, CARD, FIELD, Icon, PAGE, TITLE, Toast, WIDE } from '../log/ui';
import { useSaveWeight } from '../progress/useSaveWeight';
import { averageOn } from '../training/bodyWeight';
import { Catalog } from '../training/catalog';
import { Muscle } from '../training/exerciseLibrary';
import { activeGoals, weeklyKmTarget } from '../training/goals';
import { loadWeeks } from '../training/load';
import { newRecords } from '../training/records';
import { mondayOf, summariseWeek } from '../training/summary';

export function HomeScreen({ shown, data, catalog, today, unfinished, actions, onLog, onWeight, onOpenExercise, onGoal, onNewGoal, onSettings }: {
  /** False while the settings are open. What was typed stays. */
  shown: boolean;
  data: AppData;
  catalog: Catalog;
  today: string;
  /** Name of the unfinished workout, or empty. */
  unfinished: string;
  actions: AppActions;
  onLog: () => void;
  onWeight: () => void;
  onOpenExercise: (id: string) => void;
  onGoal: (id: string) => void;
  onNewGoal: () => void;
  onSettings: () => void;
}) {
  const { workouts, weights, goals, profile } = data;
  const unit = useUnit();
  const [goal] = activeGoals(goals);
  const goalSummary = useMemo(() => goal && summaryOf(goal, { workouts, weights, catalog }, today, unit), [goal, workouts, weights, catalog, today, unit]);
  const [message, setMessage] = useMessage();
  const isNew = workouts.length === 0 && !unfinished;
  const record = useMemo(() => {
    for (const workout of workouts) {
      const [first] = newRecords(workout, workouts, catalog.loadOf);
      if (first) return { ...first, date: workout.date };
    }
    return null;
  }, [workouts, catalog]);

  return (
    <>
      <main className={shown ? `${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6` : 'hidden'}>
        <div className="flex flex-none items-center justify-between gap-3">
          <h1 className={`${TITLE} min-w-0`}>Hi {profile.name.trim().split(/\s+/)[0]}</h1>
          <button type="button" aria-label="Settings" onClick={onSettings} className="grid size-12 flex-none place-items-center rounded-full border-[1.5px] border-line bg-card"><Icon name="person" className="size-6" /></button>
        </div>
        {isNew ? (
          <>
            <p className="text-lg">Log your first training. After that, this page shows your week and your progress.</p>
            <Button look="main" className="flex-none" onClick={onLog}>Log your first training</Button>
          </>
        ) : (
          <button type="button" onClick={onLog} className="flex min-h-18 flex-none items-center justify-between gap-3 rounded-2xl bg-main px-4 py-3 text-left text-on-main">
            <span className="flex min-w-0 flex-col">
              <span className="text-[1.375rem] leading-tight font-extrabold wrap-anywhere">{unfinished ? `Continue ${unfinished}` : 'Log training'}</span>
              {unfinished && <span className="text-sm">Not saved yet. Your sets are still here.</span>}
            </span>
            <Icon name="next" />
          </button>
        )}
        <div className="grid items-start gap-3.5 lg:grid-cols-2">
          <WeightToday key={unit} weights={weights} today={today} actions={actions} onMessage={setMessage} onOpen={onWeight} />
          {!isNew && <ThisWeek data={data} catalog={catalog} today={today} />}
          {goal ? (
            <LinkCard title={goalSummary.title} onOpen={() => onGoal(goal.id)}><GoalNumbers summary={goalSummary} /></LinkCard>
          ) : !isNew && (
            <section className={CARD}>
              <h2 className="text-lg font-bold">No goal yet</h2>
              <p className="text-dim">A goal shows how much is left and if you are on the way, such as 30 pull-ups in 12 weeks.</p>
              <Button look="outline" onClick={onNewGoal}>Set a goal</Button>
            </section>
          )}
          {record && (
            <LinkCard title="Latest record" onOpen={() => onOpenExercise(record.exerciseId)}>
              <p className="text-xl font-bold">{catalog.nameOf(record.exerciseId)}, {describeRecord(record, unit).now}</p>
              <p className="text-sm text-dim">{formatDay(record.date, today)}. {describeRecord(record, unit).before}</p>
            </LinkCard>
          )}
        </div>
      </main>
      {message && <Toast text={message.text} />}
    </>
  );
}

const LinkCard = ({ title, onOpen, children }: { title: string; onOpen: () => void; children: ReactNode }) => (
  <section className={`${CARD} gap-1.5! pt-2!`}>
    <h2><button type="button" onClick={onOpen} className="-mr-1 flex min-h-11 w-full items-center justify-between gap-3 text-left text-lg font-bold">{title}<Icon name="next" /></button></h2>
    {children}
  </section>
);

function WeightToday({ weights, today, actions, onMessage, onOpen }: Pick<AppData, 'weights'> & {
  today: string; actions: AppActions; onMessage: Parameters<typeof useSaveWeight>[0]['onMessage']; onOpen: () => void;
}) {
  const unit = useUnit();
  const [typed, setTyped] = useState('');
  const [editing, setEditing] = useState(false);
  const { save, saving, error, clearError, dialog } = useSaveWeight({ weights, today, actions, onMessage });
  const last = weights.at(-1);
  const now = weights.find(w => w.day === today);
  const average = last && averageOn(weights, last.day);

  const submit = (e: FormEvent) => { e.preventDefault(); save(typed, today, () => { setTyped(''); setEditing(false); }); };

  return (
    <LinkCard title="Weight today" onOpen={onOpen}>
      {now && !editing ? (
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold"><span className="text-[1.75rem] font-extrabold">{formatBodyWeight(now.kg, unit)}</span> {unit}</p>
          <Button look="small" aria-label="Edit today’s weight" onClick={() => { setTyped(formatBodyWeight(now.kg, unit)); setEditing(true); }}>Edit</Button>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="flex gap-2">
          <input inputMode="decimal" autoComplete="off" autoFocus={editing} aria-label={`Weight today in ${unit}`} aria-invalid={!!error} value={typed}
            placeholder={last ? `Last: ${formatBodyWeight(last.kg, unit)} ${unit}` : `${unit}, for example ${unit === 'kg' ? '68.5' : '150.5'}`} onChange={e => { setTyped(e.target.value); clearError(); }}
            className={`${FIELD} h-13! min-w-0 text-lg ${error ? 'border-danger!' : ''}`} />
          <Button look="outline" type="submit" disabled={saving} className="min-h-13! flex-none border-ink! px-5">{saving ? 'Saving…' : 'Save'}</Button>
        </form>
      )}
      {error && <p role="alert" className="text-[0.9375rem] font-semibold text-danger">{error}</p>}
      {average && <p className="text-sm text-dim">7-day average {formatBodyWeight(average, unit)} {unit}</p>}
      {dialog}
    </LinkCard>
  );
}

function ThisWeek({ data: { workouts, goals, profile }, catalog, today }: { data: AppData; catalog: Catalog; today: string }) {
  const { days, workSets, km, muscles } = useMemo(() => summariseWeek(workouts, catalog, mondayOf(today)), [workouts, catalog, today]);
  const [{ load }] = useMemo(() => loadWeeks(workouts, today, 1), [workouts, today]);
  const targets = Object.entries(profile.muscleTargets ?? {}).filter(([, n]) => n > 0) as [Muscle, number][];
  const kmTarget = weeklyKmTarget(goals, profile);
  const reached = targets.filter(([m, n]) => (muscles[m] ?? 0) >= n).length;
  const row = (label: string, value: string, of = '', share?: number) => (
    <div className="flex min-h-8 items-center gap-4">
      <dt className="flex-none font-semibold">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center justify-end gap-2.5">
        {share !== undefined && <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-field"><span className="block h-full rounded-full bg-main" style={{ width: `${Math.min(1, share) * 100}%` }} /></span>}
        <span className="flex-none"><b>{value}</b><span className="text-dim">{of}</span></span>
      </dd>
    </div>
  );

  return (
    <section className={CARD}>
      <h2 className="text-lg font-bold">This week</h2>
      <dl className="flex flex-col gap-1.5">
        {row('Training days', String(days))}
        {row('Work sets', String(workSets))}
        {targets.length > 0 && row('Muscle targets', String(reached), ` of ${targets.length}`, reached / targets.length)}
        {kmTarget ? row('Running', formatNumber(km), ` of ${formatNumber(kmTarget)} km`, km / kmTarget)
          : km > 0 && row('Running', formatNumber(km), ' km')}
        {load > 0 && row('Training load', load.toLocaleString('en-GB'), ' points')}
      </dl>
      {days === 0 && <p className="text-[0.9375rem] text-dim">No training yet this week. Rest is part of training too.</p>}
    </section>
  );
}
