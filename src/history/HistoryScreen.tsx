import { useMemo, useState } from 'react';
import { Route } from '../app/route';
import { AppActions } from '../app/types';
import { countWorkSets, describeRecord, fieldsOf, formatDay, formatMinutes, formatNumber, formatPace, MONTHS, plural } from '../log/format';
import { useMessage } from '../log/hooks';
import { AskDialog, BackTo, BottomBar, Button, CARD, Choice, FIELD, Icon, PAGE, TITLE, Toast, WIDE } from '../log/ui';
import { Catalog, searchExercises } from '../training/catalog';
import { newRecords } from '../training/records';
import { confirmed } from '../training/storage';
import { LoggedSet, Workout } from '../training/workout';
import { Calendar, GymMark, RunMark } from './Calendar';

const LIST: Route = { tab: 'History', view: 'list' };

const isRun = (s: LoggedSet, catalog: Catalog) => (catalog.loadOf(s.exerciseId) ?? (s.distanceKm ? 'run' : '')) === 'run';
const sum = (sets: LoggedSet[], field: 'distanceKm' | 'minutes') => sets.reduce((total, s) => total + (s[field] ?? 0), 0);

/** A workout can have both gym exercises and a run. */
function summarise(workout: Workout, catalog: Catalog) {
  const runs = workout.sets.filter(s => isRun(s, catalog));
  const gym = workout.sets.filter(s => !isRun(s, catalog));
  return { hasGym: gym.length > 0, hasRun: runs.length > 0, workSets: countWorkSets({ ...workout, sets: gym }), km: sum(runs, 'distanceKm'), minutes: sum(runs, 'minutes') };
}

interface Props {
  route: Route;
  go: (route: Route) => void;
  back: (to: Route) => void;
  workouts: Workout[];
  catalog: Catalog;
  today: string;
  actions: AppActions;
  onOpenExercise: (id: string) => void;
  onEdit: (workout: Workout) => void;
  onRepeat: (workout: Workout) => void;
  onSaveAsPlan: (workout: Workout) => void;
}

export function HistoryScreen(props: Props) {
  const { route, go, back, workouts, actions } = props;
  const [asking, setAsking] = useState<Workout | null>(null);
  const [message, setMessage] = useMessage();
  const workout = route.view === 'one' ? workouts.find(w => w.id === route.id) : undefined;

  const remove = async (w: Workout) => {
    setAsking(null);
    try {
      await confirmed(() => actions.deleteWorkout(w.id));
      setMessage({ text: 'Workout deleted' });
      back(LIST);
    } catch {
      setMessage({ text: 'Not deleted. Check your connection and try again.' });
    }
  };

  return (
    <>
      {workout
        ? <WorkoutPage {...props} workout={workout} onBack={() => back(LIST)} onDelete={() => setAsking(workout)} />
        : <WorkoutList {...props} onOpen={w => go({ tab: 'History', view: 'one', id: w.id })} onLog={() => go({ tab: 'Log', view: 'start' })} />}
      {message && <Toast text={message.text} />}
      {asking && (
        <AskDialog title={`Delete ${asking.name}, ${formatDay(asking.date, props.today)}?`} yes="Delete workout"
          text="This can’t be undone. Your charts and records are worked out again without it."
          onYes={() => remove(asking)} onNo={() => setAsking(null)} />
      )}
    </>
  );
}

const FIRST_SHOWN = 12;

function WorkoutList({ workouts, catalog, today, onOpen, onLog }: Props & { onOpen: (w: Workout) => void; onLog: () => void }) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'All' | 'Gym' | 'Running'>('All');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState('');
  const [shown, setShown] = useState(FIRST_SHOWN);

  const facts = useMemo(() => new Map(workouts.map(w => [w.id, summarise(w, catalog)])), [workouts, catalog]);
  const found = useMemo(() => {
    const text = query.trim().toLowerCase();
    const matching = new Set(text ? searchExercises(catalog.all, query, 'All').map(e => e.id) : []);
    return workouts.filter(w => {
      const { hasGym, hasRun } = facts.get(w.id)!;
      return (kind === 'All' || (kind === 'Gym' ? hasGym : hasRun)) && (!day || w.date === day)
        && (!text || w.name.toLowerCase().includes(text) || w.sets.some(s => matching.has(s.exerciseId)));
    });
  }, [workouts, catalog, facts, query, kind, day]);
  const list = found.slice(0, shown);
  const withRecord = useMemo(
    () => new Set(list.filter(w => newRecords(w, workouts, catalog.loadOf).length > 0).map(w => w.id)),
    [found, shown, workouts, catalog],
  );
  const months = [...new Set(list.map(w => w.date.slice(0, 7)))];

  if (workouts.length === 0) {
    return (
      <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6`}>
        <h1 className={TITLE}>History</h1>
        <section className={CARD}>
          <h2 className="text-lg font-bold">No workouts yet</h2>
          <p className="text-dim">Your workouts appear here after you save them.</p>
          <Button look="main" onClick={onLog}>Log training</Button>
        </section>
      </main>
    );
  }

  return (
    <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6`}>
      <h1 className={TITLE}>History</h1>
      <div className="grid items-start gap-[1.125rem] lg:grid-cols-2">
        <Calendar month={month} day={day} today={today} onMonth={m => { setMonth(m); setDay(''); }} onDay={setDay}
          marksOf={d => {
            const all = workouts.filter(w => w.date === d).map(w => facts.get(w.id)!);
            return { gym: all.some(f => f.hasGym), run: all.some(f => f.hasRun) };
          }} />
        <div className="flex min-w-0 flex-col gap-3.5">
          <input type="search" aria-label="Search workout or exercise" placeholder="Search workout or exercise" value={query} onChange={e => setQuery(e.target.value)} className={`${FIELD} bg-card!`} />
          <div role="group" aria-label="Kind of training" className="flex flex-wrap gap-2">
            {(['All', 'Gym', 'Running'] as const).map(k => <Choice key={k} on={k === kind} className="rounded-full px-3.5 text-[0.9375rem]" onClick={() => setKind(k)}>{k}</Choice>)}
          </div>
          {day && (
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{formatDay(day, today)}</h2>
              <Button look="link" onClick={() => setDay('')}>Show all days</Button>
            </div>
          )}
          {found.length === 0 && (
            <section role="status" className={CARD}>
              <h2 className="text-lg font-bold">Nothing found</h2>
              <p className="text-dim">{query.trim() ? `No workout or exercise matches “${query.trim()}”.` : 'No workouts of this kind here.'}</p>
              <Button look="outline" onClick={() => { setQuery(''); setKind('All'); setDay(''); }}>Clear search and filters</Button>
            </section>
          )}
          {months.map(m => (
            <section key={m} className="flex flex-col gap-2">
              <h2 className="mt-1.5 font-bold text-dim">{MONTHS[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</h2>
              {list.filter(w => w.date.startsWith(m)).map(w => {
                const { hasGym, hasRun, workSets, km, minutes } = facts.get(w.id)!;
                const parts = [
                  formatDay(w.date, today),
                  hasGym && plural(workSets, 'work set'),
                  hasRun && `${formatNumber(km)} km${minutes ? ` in ${formatMinutes(minutes)}` : ''}`,
                  hasGym && w.durationMin && `${formatNumber(w.durationMin)} min`,
                ].filter(Boolean);
                return (
                  <button type="button" key={w.id} onClick={() => onOpen(w)} className="flex min-h-[4.25rem] w-full items-center gap-3 rounded-[0.875rem] bg-card px-3.5 py-2.5 text-left">
                    <span className="flex flex-col gap-1">{hasGym && <GymMark />}{hasRun && <RunMark />}</span>
                    <span className="flex min-w-0 flex-1 flex-col"><span className="font-bold wrap-anywhere">{w.name}</span><span className="text-sm text-dim">{parts.join(', ')}</span></span>
                    {withRecord.has(w.id) && <span className="text-[0.8125rem] font-bold text-main">Record</span>}
                    <Icon name="next" />
                  </button>
                );
              })}
            </section>
          ))}
          {found.length > shown && <Button look="outline" onClick={() => setShown(shown + 20)}>Show older workouts</Button>}
        </div>
      </div>
    </main>
  );
}

function WorkoutPage({ workout, workouts, catalog, onOpenExercise, onEdit, onRepeat, onSaveAsPlan, onBack, onDelete }: Props & {
  workout: Workout; onBack: () => void; onDelete: () => void;
}) {
  const { hasGym, workSets, km, minutes } = summarise(workout, catalog);
  const records = newRecords(workout, workouts, catalog.loadOf);
  const hardness = [workout.hardness === undefined ? '–' : `${workout.hardness}/10`, 'hardness'];
  const facts = hasGym
    ? [[workSets, 'work sets'], [workout.durationMin === undefined ? '–' : formatNumber(workout.durationMin), 'minutes'], hardness]
    : [[formatNumber(km), 'km'], [minutes ? formatMinutes(minutes) : '–', 'minutes'], hardness];

  return (
    <>
      <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-5 pb-6`}>
        <BackTo label="History" onClick={onBack} />
        <div className="flex flex-col gap-1">
          <h1 className={TITLE}>{workout.name}</h1>
          <p className="text-dim">{formatDay(workout.date, '')}</p>
        </div>
        {workout.old && <p className="rounded-xl bg-card px-3.5 py-3 text-[0.9375rem]">From the old app, which didn’t ask for duration or hardness.</p>}
        <dl className="grid grid-cols-3 gap-3">
          {facts.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-dim">{label}</dt><dd className="text-[1.75rem] leading-tight font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
        {records.length > 0 && (
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-main px-4 py-3">
            <h2 className="font-bold text-main">{records.length > 1 ? `${records.length} records` : 'Record'}</h2>
            {records.map(r => {
              const text = describeRecord(r);
              return <p key={r.exerciseId} className="flex flex-col"><b>{catalog.nameOf(r.exerciseId)}, {text.now}</b><span className="text-sm text-dim">{text.before}</span></p>;
            })}
          </section>
        )}
        {workout.note && <section className={`${CARD} gap-1!`}><h2 className="text-lg font-bold">Note</h2><p className="whitespace-pre-wrap wrap-anywhere">{workout.note}</p></section>}
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {[...new Set(workout.sets.map(s => s.exerciseId))].map(id => (
            <SetTable key={id} sets={workout.sets.filter(s => s.exerciseId === id)} id={id} catalog={catalog} onOpen={() => onOpenExercise(id)} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button look="outline" onClick={() => onEdit(workout)}>Edit</Button>
          <Button look="outline" onClick={() => onSaveAsPlan(workout)}>Save as plan</Button>
        </div>
        <Button look="danger" className="flex-none" onClick={onDelete}>Delete workout</Button>
      </main>
      <BottomBar><Button look="main" onClick={() => onRepeat(workout)}>Repeat this training</Button></BottomBar>
    </>
  );
}

function SetTable({ sets, id, catalog, onOpen }: { sets: LoggedSet[]; id: string; catalog: Catalog; onOpen: () => void }) {
  const run = isRun(sets[0], catalog);
  const load = catalog.loadOf(id) ?? (run ? 'run' : undefined);
  const { a, b, labelA, labelB } = fieldsOf(load);
  const hasRpe = sets.some(s => s.rpe !== undefined);
  let number = 0;
  return (
    <section className={`${CARD} gap-1!`}>
      <h2 className="text-lg">
        {catalog.get(id)
          ? <button type="button" onClick={onOpen} className="flex min-h-11 items-center gap-1.5 text-left font-bold">{catalog.nameOf(id)}<Icon name="next" /></button>
          : <span className="flex min-h-11 items-center font-bold">{catalog.nameOf(id)}</span>}
      </h2>
      <table className="w-full text-left">
        <thead><tr className="text-[0.8125rem] text-dim [&>th]:font-semibold"><th className="w-1/4 py-1">Set</th><th>{labelA}</th><th>{labelB}</th>{hasRpe && <th>RPE</th>}</tr></thead>
        <tbody>
          {sets.map(s => {
            const tag = s.setType === 'Warm-up' ? 'Warm-up' : `${++number}${s.setType === 'Failure' ? ', failure' : ''}`;
            // Timed sets from the old app only have reps.
            const amount = s[b] ?? (load === 'time' && s.reps ? `${s.reps} reps` : undefined);
            return (
              <tr key={s.id} className="border-t border-line">
                <td className={`py-2 font-semibold ${s.setType === 'Warm-up' ? 'text-dim' : ''}`}>{tag}</td>
                <td className="font-bold">{s[a] || '–'}</td>
                <td className="font-bold">{run && s.minutes ? formatMinutes(s.minutes) : amount ?? '–'}</td>
                {hasRpe && <td>{s.rpe ?? '–'}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      {run && sets.map(s => (s.distanceKm && s.minutes
        ? <p key={s.id} className="text-sm text-dim">{s.runType ? `${s.runType} run, ` : ''}{formatPace(s.minutes, s.distanceKm)} min per km</p> : null))}
    </section>
  );
}
