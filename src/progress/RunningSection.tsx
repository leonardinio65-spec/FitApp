import { useMemo, useState } from 'react';
import { CardHead, ChartCard } from '../charts/ChartCard';
import { paceTicks } from '../charts/scale';
import { formatDay, formatMinutes, formatNumber, formatPace, formatShortDay } from '../log/format';
import { CARD, Choice } from '../log/ui';
import { addDays } from '../training/bodyWeight';
import { Catalog } from '../training/catalog';
import { weeklyKmTarget } from '../training/goals';
import { RaceTime, raceTimes, RECENT_DAYS, SHORTEST_KM } from '../training/raceTimes';
import { bigStep, mondayOf, Run, runsOf } from '../training/summary';
import { RunType, Workout } from '../training/workout';
import type { SectionProps } from './ProgressScreen';

const TYPES: RunType[] = ['Easy', 'Long', 'Interval', 'Tempo'];
const WEEKS = 12;
/** The note about a much longer run disappears after two weeks. */
const NOTE_DAYS = 14;
const FIRST_SHOWN = 5;

/** The last 12 weeks, oldest first. */
const weeksOf = (runs: Run[], today: string) =>
  Array.from({ length: WEEKS }, (_, i) => addDays(mondayOf(today), -7 * (WEEKS - 1 - i)))
    .map(monday => ({ monday, runs: runs.filter(r => mondayOf(r.workout.date) === monday) }));

export function WeeklyKmCard({ workouts, catalog, today, target }: { workouts: Workout[]; catalog: Catalog; today: string; target?: number }) {
  const runs = useMemo(() => runsOf(workouts, catalog), [workouts, catalog]);
  const points = weeksOf(runs, today).map(w => {
    const value = w.runs.reduce((sum, r) => sum + r.km, 0);
    return { day: w.monday, value, text: `Week of ${formatShortDay(w.monday)}: ${value > 0 ? `${formatNumber(value)} km` : 'no runs'}` };
  });
  return (
    <ChartCard title="Kilometres per week" bars target={target} points={runs.length > 0 ? points : []} unit={target ? `of ${formatNumber(target)} km` : 'km'}
      value={points[WEEKS - 1].value} latest="This week, until Sunday" legend="Km per week" empty="No runs yet. Log one, and your weeks appear here."
      info={{ plain: 'All kilometres you ran in a week, Monday to Sunday.', formula: 'Sum of km of all runs', source: 'A fact from your log. The target is your own choice.' }} />
  );
}

export function RunningSection({ data: { workouts, goals, profile }, catalog, today, onOpenWorkout }: SectionProps) {
  const [type, setType] = useState<RunType>('Easy');
  const runs = useMemo(() => runsOf(workouts, catalog), [workouts, catalog]);
  const sameType = useMemo(() => runsOf(workouts, catalog, type), [workouts, catalog, type]);

  const times = useMemo(() => raceTimes(workouts, catalog, today), [workouts, catalog, today]);

  const weeks = weeksOf(runs, today);
  const longest = (list: Run[]) => list.reduce<Run | null>((best, r) => (!best || r.km > best.km ? r : best), null);
  const describe = (r: Run) => `${formatDay(r.workout.date, today)}: ${formatNumber(r.km)} km${r.minutes ? ` in ${formatMinutes(r.minutes)}` : ''}`;
  const longPoints = weeks.slice(0, -1).flatMap(w => {
    const run = longest(w.runs);
    return run ? [{ day: w.monday, value: run.km, text: describe(run) }] : [];
  });
  const top = longest(runs);

  const stepRun = runs.filter(r => r.workout.date >= addDays(today, -NOTE_DAYS) && bigStep(r, runs)).at(-1);
  const before = stepRun && bigStep(stepRun, runs);
  const note = stepRun && before ? `Your run on ${formatDay(stepRun.workout.date, today)} was ${Math.round((stepRun.km / before - 1) * 100)}% longer than your longest in the 30 days before (${formatNumber(before)} km). Smaller steps give your legs more time to get used to it.` : undefined;

  const last = sameType.at(-1);
  const name = type.toLowerCase();

  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3.5">
        <WeeklyKmCard workouts={workouts} catalog={catalog} today={today} target={weeklyKmTarget(goals, profile)} />
        {top && (
          <ChartCard title="Longest run" points={longPoints} unit="km" value={top.km} latest={formatDay(top.workout.date, today)} note={note}
            legend="Longest run of each finished week" empty="The chart starts when this week is over."
            info={{
              plain: 'Your longest run in each week with a run.', formula: 'Highest km of one run',
              source: 'A note appears when a run is more than 10% longer than your longest in the 30 days before. A study linked this to more injuries, but can’t prove the cause.',
            }} />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3.5">
        {runs.length > 0 && <RaceTimesCard times={times} today={today} />}
        <h2 className="text-lg font-bold">Pace by type of run</h2>
        <div role="group" aria-label="Type of run" className="grid grid-cols-4 gap-1.5">
          {TYPES.map(t => <Choice key={t} on={t === type} className="rounded-xl text-[0.9375rem]" onClick={() => setType(t)}>{t}</Choice>)}
        </div>
        <ChartCard key={type} title={`${type} runs, pace`} lowIsHigh format={formatMinutes} ticks={paceTicks} unit="min per km"
          points={sameType.map(r => ({ day: r.workout.date, value: r.minutes / r.km, text: `${formatDay(r.workout.date, today)}: ${formatPace(r.minutes, r.km)} min per km, ${formatNumber(r.km)} km in ${formatMinutes(r.minutes)}` }))}
          latest={last ? `Last ${name} run, ${formatDay(last.workout.date, today)}` : ''} legend="Pace, higher is faster" empty={`No ${name} runs yet. Choose the type when you log a run.`}
          info={{ plain: 'How long you need for one kilometre. Faster is drawn higher.', formula: 'Total minutes ÷ total km', source: 'Only runs of the same type are compared.' }} />
        {sameType.length > 0 && (
          <section className={`${CARD} gap-1!`}>
            <h2 className="text-lg font-bold">Last {name} runs</h2>
            {[...sameType].reverse().slice(0, FIRST_SHOWN).map(r => (
              <button type="button" key={r.workout.id} onClick={() => onOpenWorkout(r.workout.id)} className="flex min-h-14 items-center justify-between gap-3 border-t border-line text-left">
                <span className="text-dim">{formatDay(r.workout.date, today)}</span>
                <span className="flex flex-col text-right"><b>{formatNumber(r.km)} km</b><span className="text-sm text-dim">{formatMinutes(r.minutes)}, {formatPace(r.minutes, r.km)} per km</span></span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

/** Hours only when needed: "28:40" or "2:11:05". */
function formatTime(minutes: number) {
  const seconds = Math.round(minutes * 60);
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return (parts[0] > 0 ? parts : parts.slice(1)).map((n, i) => (i === 0 ? String(n) : String(n).padStart(2, '0'))).join(':');
}

function RaceTimesCard({ times, today }: { times: RaceTime[]; today: string }) {
  const from = times.find(t => t.estimate)?.estimate?.from;
  return (
    <section className={CARD}>
      <CardHead title="Best times" info={{
        plain: 'Your best is a real run of that distance, at most 5% longer. The estimate says what your recent runs suggest for one hard run.',
        formula: 'Estimate: time × (distance ÷ your run) to the power of 1.06',
        source: `Riegel’s formula, from the run of the last ${RECENT_DAYS / 7} weeks that gives the fastest time. Runs under ${SHORTEST_KM} km and intervals are left out, and nothing is shown for more than about twice the distance you ran.`,
      }} />
      <ul>
        {times.map(({ name, best, estimate }) => (
          <li key={name} className="flex min-h-14 items-center justify-between gap-3 border-t border-line py-2">
            <span className="flex flex-col"><b>{name}</b><span className="text-sm text-dim">{best ? `Your best, ${formatDay(best.day, today)}` : 'Not run yet'}</span></span>
            <span className="flex flex-col text-right">
              {best && <b className="text-lg">{formatTime(best.minutes)}</b>}
              {estimate && <span className="text-sm font-semibold text-second">Estimate {formatTime(estimate.minutes)}</span>}
            </span>
          </li>
        ))}
      </ul>
      {from && <p className="text-sm text-dim">The estimate comes from {formatNumber(from.km)} km in {formatTime(from.minutes)} on {formatDay(from.day, today)}. If that was an easy run, you can probably run faster.</p>}
    </section>
  );
}
