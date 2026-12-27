import { useMemo } from 'react';
import { ChartCard } from '../charts/ChartCard';
import { formatDay, formatShortDay, plural } from '../log/format';
import { CARD, Icon } from '../log/ui';
import { loadWeeks, trainingLoad, usualLoad } from '../training/load';
import { Workout } from '../training/workout';
import type { SectionProps } from './ProgressScreen';

const WEEKS = 12;
const LAST_SHOWN = 8;

const whole = (n: number) => Math.round(n).toLocaleString('en-GB');

export function LoadSection({ data: { workouts }, today, onOpenWorkout }: SectionProps) {
  const weeks = useMemo(() => loadWeeks(workouts, today, WEEKS), [workouts, today]);
  const usual = useMemo(() => usualLoad(workouts, today), [workouts, today]);
  const now = weeks[WEEKS - 1];
  const missing = workouts.filter(w => trainingLoad(w) === null && w.date >= weeks[0].monday && w.date <= today);
  const leftOut = (n: number) => (n > 0 ? `, ${plural(n, 'workout')} left out` : '');

  const list = (title: string, shown: Workout[]) => (
    <section className={`${CARD} gap-1!`}>
      <h2 className="text-lg font-bold">{title}</h2>
      {shown.slice(0, LAST_SHOWN).map(w => {
        const load = trainingLoad(w);
        return (
          <button type="button" key={w.id} onClick={() => onOpenWorkout(w.id)} className="flex min-h-15 items-center gap-3 border-t border-line text-left">
            <span className="flex min-w-0 flex-1 flex-col"><b className="wrap-anywhere">{w.name}</b><span className="text-sm text-dim">{formatDay(w.date, today)}</span></span>
            {load === null ? <span className="text-right text-sm text-dim">{w.hardness === undefined ? 'Hardness' : 'Minutes'} missing</span>
              : <span className="flex flex-col text-right"><b>{whole(load)}</b><span className="text-sm text-dim">{w.hardness} × {w.durationMin} min</span></span>}
            <Icon name="next" />
          </button>
        );
      })}
    </section>
  );

  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-2">
      <ChartCard title="Training load per week" estimate bars format={whole} unit="points" value={now.load} latest="This week, until Sunday"
        points={weeks.some(w => w.counted > 0) ? weeks.map(w => ({
          day: w.monday, value: w.load,
          text: `Week of ${formatShortDay(w.monday)}: ${w.counted > 0 ? `${whole(w.load)} points from ${plural(w.counted, 'workout')}` : 'no load'}${leftOut(w.missing)}`,
        })) : []}
        target={usual ?? undefined} targetText={usual ? `Your usual week, ${whole(usual)}` : undefined}
        note={missing.length > 0 ? `${plural(missing.length, 'workout')} in these 12 weeks ${missing.length === 1 ? 'has' : 'have'} no hardness or no minutes. Open ${missing.length === 1 ? 'it' : 'them'} under “Not counted yet” to add what is missing.` : undefined}
        empty="No load yet. After a workout, enter how hard it was and how long it took."
        info={{
          plain: 'How much training a week was in total, gym and running together. Use it to compare your own weeks, not people.',
          formula: 'Hardness (0 to 10) × minutes, added up per week. 60 minutes at 7 is 420 points',
          source: 'The method is tested in many sports, but it is less exact for gym sessions. Your usual week is the average of the 4 finished weeks before this one.',
        }} />
      <div className="flex min-w-0 flex-col gap-3.5">
        {missing.length > 0 && list('Not counted yet', missing)}
        {workouts.length > 0 && list('Last workouts', workouts)}
      </div>
    </div>
  );
}
