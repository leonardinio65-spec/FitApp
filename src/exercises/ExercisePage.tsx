import { useMemo, useState } from 'react';
import { BodyMap } from '../charts/BodyMap';
import { ChartCard } from '../charts/ChartCard';
import { describeSets, formatDay, formatNumber } from '../log/format';
import { BackTo, Button, CARD, PAGE, TITLE, WIDE } from '../log/ui';
import { CatalogExercise } from '../training/catalog';
import { LoadType } from '../training/exerciseLibrary';
import { bestResults, daysOf, ExerciseDay, kindsOf, ResultKind, topSet } from '../training/results';
import { LoggedSet, Workout } from '../training/workout';
import { LOAD_TEXT } from './ExerciseForm';
import { OwnMark } from './ExercisesScreen';

const KINDS: Record<ResultKind, { record: string; chart: string; unit: string; prefix?: string; empty: string; info: { plain: string; formula: string; source: string } }> = {
  weight: {
    record: 'Heaviest weight', chart: 'Best set', unit: 'kg', empty: 'No results yet.',
    info: { plain: 'The heaviest work set of each training day.', formula: 'Highest kg among work and failure sets', source: 'A fact from your log, not an estimate.' },
  },
  'estimated-max': {
    record: 'Best estimated maximum', chart: 'Estimated maximum', unit: 'kg', prefix: '≈ ',
    empty: 'No estimate. It needs a set with RPE, and at most 10 reps counting the reps you had left.',
    info: {
      plain: 'What you could probably lift once. It is a guess, so small ups and downs mean little.',
      formula: 'Weight × (1 + (reps + reps left) ÷ 30). Reps left = 10 − RPE',
      source: 'Shown only with RPE and at most 10 reps, counting reps left. Reynolds and colleagues found estimates less exact above that.',
    },
  },
  reps: {
    record: 'Most reps in one set', chart: 'Most reps, body weight only', unit: 'reps', empty: 'No sets without added weight yet.',
    info: { plain: 'The most reps in one set without added weight.', formula: 'Highest reps among work and failure sets', source: 'A fact from your log. Assisted sets don’t count.' },
  },
  'added-weight': {
    record: 'Most added weight', chart: 'Most added weight', unit: 'kg', prefix: '+', empty: 'No sets with added weight yet.',
    info: { plain: 'The most added weight in one set.', formula: 'Highest + kg among work and failure sets', source: 'A fact from your log, shown apart from reps because the two can’t be compared.' },
  },
  time: {
    record: 'Longest time', chart: 'Longest time', unit: 'sec', empty: 'No results yet.',
    info: { plain: 'The longest hold in one set.', formula: 'Highest seconds among work and failure sets', source: 'A fact from your log.' },
  },
};

function describeTop(kind: ResultKind, value: number, set: LoggedSet) {
  switch (kind) {
    case 'reps': return `${set.reps} reps`;
    case 'added-weight': return `+${set.weight} kg × ${set.reps}`;
    case 'time': return `${set.seconds} sec`;
    case 'estimated-max': return `about ${formatNumber(value)} kg, from ${set.weight} kg × ${set.reps}, ${set.rpe === undefined ? 'to failure' : `RPE ${set.rpe}`}`;
    case 'weight': return `${set.weight} kg × ${set.reps}`;
  }
}

/** One chart for each kind of result that makes sense for the exercise. */
export function StrengthCharts({ days, load, today }: { days: ExerciseDay[]; load: LoadType; today: string }) {
  return kindsOf(load).map(kind => {
    const points = days.flatMap(({ workout, sets }) => {
      const top = topSet(sets, load, kind);
      return top ? [{ day: workout.date, value: top.value, text: `${formatDay(workout.date, today)}: ${describeTop(kind, top.value, top.set)}` }] : [];
    });
    const { chart, unit, prefix, empty, info } = KINDS[kind];
    const last = points.at(-1);
    return <ChartCard key={kind} title={chart} points={points} unit={unit} prefix={prefix} estimate={kind === 'estimated-max'} empty={empty} info={info} latest={last ? `Last time, ${formatDay(last.day, today)}` : ''} />;
  });
}

const FIRST_DAYS = 5;

export function ExercisePage({ exercise, isOwn, isHidden, workouts, today, onBack, onSetGoal, onEdit, onHide, onOpenWorkout }: {
  exercise: CatalogExercise;
  isOwn: boolean;
  isHidden: boolean;
  workouts: Workout[];
  today: string;
  onBack: () => void;
  onSetGoal: () => void;
  onEdit: () => void;
  onHide: (away: boolean) => void;
  onOpenWorkout: (id: string) => void;
}) {
  const [allDays, setAllDays] = useState(false);
  const { load, main, helpers } = exercise;
  const days = useMemo(() => daysOf(workouts, exercise.id), [workouts, exercise.id]);
  const best = days.length > 1 ? bestResults(days, load) : [];
  const noRecords = days.length === 0 ? 'You haven’t logged this exercise yet.'
    : load === 'run' ? 'Your runs are listed below.'
    : load === 'assisted' ? 'Assisted sets have no records, because the help changes the result.'
    : days.length === 1 ? 'Your first workout is the starting point. Records start with the next one.' : 'No results that can be compared yet.';

  return (
    <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-5 pb-6`}>
      <BackTo label="Exercises" onClick={onBack} />
      <h1 className={`${TITLE} flex flex-wrap items-center gap-3`}>{exercise.name}{isOwn && <OwnMark />}</h1>
      {isHidden && (
        <div className="flex items-center justify-between gap-3 rounded-[0.875rem] bg-card px-3.5 py-2.5">
          <span className="font-semibold">Hidden. It doesn’t appear when you log.</span>
          <Button look="small" className="flex-none" onClick={() => onHide(false)}>Show again</Button>
        </div>
      )}
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3.5">
          <section className={CARD}>
            <h2 className="text-lg font-bold">How it counts</h2>
            <p><b>You enter:</b> {LOAD_TEXT[load]}</p>
            {main.length > 0 && (
              <div className="grid grid-cols-2 items-center gap-3.5">
                <BodyMap label={`Main: ${main.join(', ')}. Helper: ${helpers.join(', ') || 'none'}.`} lookOf={m => (
                  main.includes(m) ? { fill: 'var(--color-main)', stroke: 'var(--color-app)' }
                    : helpers.includes(m) ? { fill: 'var(--color-second)', stroke: 'var(--color-app)' }
                      : { fill: 'var(--color-card)', stroke: 'var(--color-line)' })} />
                <div className="flex flex-col gap-3.5">
                  {([['Main', 'one full set', main, 'bg-main'], ['Helper', 'half a set', helpers, 'bg-second']] as const).map(([name, count, muscles, colour]) => (
                    <p key={name} className="flex gap-2">
                      <span aria-hidden="true" className={`mt-1 size-3.5 flex-none rounded ${colour}`} />
                      <span><b>{name}</b>, {count}<br /><span className="text-dim">{muscles.join(', ') || 'None'}</span></span>
                    </p>
                  ))}
                </div>
              </div>
            )}
          </section>
          <section className={`${CARD} gap-1!`}>
            <h2 className="text-lg font-bold">Records</h2>
            {best.length === 0 && <p className="text-dim">{noRecords}</p>}
            {best.map(r => (
              <div key={r.kind} className="flex items-center justify-between gap-3 border-t border-line py-2">
                <span className="flex flex-col"><span className="font-semibold">{KINDS[r.kind].record}</span><span className="text-sm text-dim">{formatDay(r.workout.date, today)}{r.kind === 'estimated-max' && ', estimate'}</span></span>
                <span className="flex-none text-lg font-extrabold">{KINDS[r.kind].prefix}{formatNumber(r.value)} {KINDS[r.kind].unit}</span>
              </div>
            ))}
          </section>
        </div>
        {days.length > 0 && (
          <div className="flex min-w-0 flex-col gap-3.5">
            <StrengthCharts days={days} load={load} today={today} />
            <section className={`${CARD} gap-1!`}>
              <h2 className="text-lg font-bold">Past sets</h2>
              {[...days].reverse().slice(0, allDays ? undefined : FIRST_DAYS).map(({ workout, sets }) => (
                <button type="button" key={workout.id} aria-label={`Open ${workout.name}, ${formatDay(workout.date, today)}`} onClick={() => onOpenWorkout(workout.id)}
                  className="flex min-h-11 items-center justify-between gap-4 border-t border-line py-2 text-left text-[0.9375rem]">
                  <span className="flex-none text-dim">{formatDay(workout.date, today)}</span><span className="text-right font-semibold">{describeSets(load, sets)}</span>
                </button>
              ))}
              {days.length > FIRST_DAYS && !allDays && <Button look="link" className="self-start" onClick={() => setAllDays(true)}>Show all</Button>}
            </section>
          </div>
        )}
      </div>
      {!isHidden && !['time', 'assisted', 'run'].includes(load) && <Button look="outline" className="flex-none" onClick={onSetGoal}>Set goal</Button>}
      {isOwn && <Button look="outline" className="flex-none" onClick={onEdit}>Edit exercise</Button>}
      {!isHidden && <Button look="outline" className="flex-none" onClick={() => onHide(true)}>Hide exercise</Button>}
    </main>
  );
}
