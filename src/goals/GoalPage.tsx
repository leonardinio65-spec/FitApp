import { useUnit } from '../app/unit';
import { ChartCard, ChartLine } from '../charts/ChartCard';
import { paceTicks, ticksFor } from '../charts/scale';
import { formatDay, formatLongDay, formatShortDay } from '../log/format';
import { BackTo, Button, CARD, PAGE, TITLE, WIDE } from '../log/ui';
import { WeeklyKmCard } from '../progress/RunningSection';
import { addDays } from '../training/bodyWeight';
import { DatedGoal, GoalSource, progressOf, weeklyProgress } from '../training/goals';
import { fromKg } from '../training/units';
import { Goal } from '../training/workout';
import { GoalNumbers, summaryOf } from './GoalParts';
import { describeChange, showValue, unitOf, withUnit } from './goalText';

export function GoalPage({ goal, source, today, onBack, onEdit, onNew, onMove, onFinish, onReopen, onDelete }: {
  goal: Goal;
  source: GoalSource;
  today: string;
  onBack: () => void;
  onEdit: () => void;
  onNew: () => void;
  /** Chooses a later end date. */
  onMove: (endDate: string) => void;
  onFinish: () => void;
  onReopen: () => void;
  onDelete: () => void;
}) {
  const unit = useUnit();
  const summary = summaryOf(goal, source, today, unit);
  const dated = goal.type === 'weekly-km' ? null : { goal, progress: progressOf(goal, source, today) };
  const { finishedDate } = goal;

  const lines = [finishedDate ? `Finished on ${formatLongDay(finishedDate)}` : summary.when];
  if (dated) {
    const { perWeek, forecast, status } = dated.progress;
    lines.push(`Started at ${withUnit(goal.type, goal.start, unit)} on ${formatShortDay(goal.startDate)}`);
    if (!finishedDate) {
      if (perWeek !== null) lines.push(`${describeChange(goal.type, perWeek, unit)} per week needed`);
      if (forecast) lines.push(`Forecast: around ${formatLongDay(forecast)} (estimate)`);
      if (dated.goal.endDate <= today && status !== 'reached') lines.push('The end date is here. You can choose a later one under Edit.');
    }
  } else {
    const { weeks, weeksReached } = weeklyProgress(goal.target, source, finishedDate ?? today);
    lines.push(`${weeksReached} of the last ${weeks} weeks reached the target`);
  }
  const later = dated && !finishedDate && dated.progress.status === 'behind' && dated.progress.forecast && dated.progress.forecast > dated.goal.endDate
    ? dated.progress.forecast : null;

  return (
    <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-5 pb-6`}>
      <BackTo label="Goals" onClick={onBack} />
      <h1 className={TITLE}>{summary.title}</h1>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3.5">
          <section aria-label="Where you are" className={CARD}>
            <GoalNumbers summary={summary} big />
            <div className="flex flex-col gap-1 border-t border-line pt-2.5">{lines.map(l => <p key={l}>{l}</p>)}</div>
          </section>
          {dated && !finishedDate && summary.status === 'reached' && (
            <section className={`${CARD} border-2 border-main bg-transparent!`}>
              <h2 className="text-xl font-extrabold">You did it. What comes next?</h2>
              <Button look="main" onClick={onNew}>Set a new goal</Button>
            </section>
          )}
          {later && (
            <section className={CARD}>
              <p><b>At this pace you get there around {formatLongDay(later)}.</b> <span className="text-dim">That is an estimate. A later date is fine.</span></p>
              <Button look="outline" onClick={() => onMove(later)}>Move the date to {formatLongDay(later)}</Button>
            </section>
          )}
        </div>
        {dated ? <WayChart {...dated} today={today} />
          : <WeeklyKmCard workouts={source.workouts} catalog={source.catalog} today={today} target={goal.target} />}
      </div>
      <div className="grid flex-none grid-cols-2 gap-2.5">
        {finishedDate ? <Button look="outline" className="col-span-2" onClick={onReopen}>Continue this goal</Button> : (
          <>
            <Button look="outline" onClick={onEdit}>Edit</Button>
            <Button look="outline" onClick={onFinish}>Mark as finished</Button>
          </>
        )}
      </div>
      <Button look="danger" className="flex-none" onClick={onDelete}>Delete goal</Button>
    </main>
  );
}

const FORECAST_FROM_DAYS = 42;

function WayChart({ goal, progress: { points, trend, forecast }, today }: { goal: DatedGoal; progress: ReturnType<typeof progressOf>; today: string }) {
  const unit = useUnit();
  const { type, start, target, startDate, endDate, finishedDate } = goal;
  const weight = type === 'body-weight';
  // The lines of the chart need round numbers in the unit that is shown.
  const shown = (value: number) => (weight || type === 'weight' ? fromKg(value, unit) : value);
  const asOf = finishedDate ?? today;
  const lines: ChartLine[] = [{ from: { day: startDate, value: shown(start) }, to: { day: endDate, value: shown(target) }, text: 'Line to the target' }];
  if (trend && forecast) {
    const recent = addDays(asOf, -FORECAST_FROM_DAYS);
    const from = recent > startDate ? recent : startDate;
    const to = forecast < endDate ? forecast : endDate;
    if (to > from) lines.push({ from: { day: from, value: shown(trend(from)) }, to: { day: to, value: shown(trend(to)) }, text: 'Forecast (estimate)', estimate: true });
  }
  const describe = (value: number) => {
    if (weight) return `7-day average ${withUnit(type, value, unit)}`;
    if (goal.type === 'weight') return `${withUnit(type, value, unit)} for ${goal.reps} reps or more`;
    return type === 'run-time' ? `${showValue(type, value, unit)} ${unitOf(type, unit)}` : withUnit(type, value, unit);
  };
  return (
    <ChartCard title="Way to the target" lines={lines} dots={weight} legend={weight ? '7-day average' : 'Your results'}
      points={points.map(p => ({ day: p.day, value: shown(p.value), text: `${formatDay(p.day, today)}: ${describe(p.value)}` }))}
      format={type === 'run-time' ? v => showValue(type, v, unit) : undefined} ticks={type === 'run-time' && Math.abs(target - start) < 3 ? paceTicks : ticksFor}
      single="Not enough results for a forecast yet. It needs at least 3 in 6 weeks."
      empty={weight ? 'No weight since the start yet. Enter one, and your way appears here.' : 'No result since the start yet. Log a training, and your way appears here.'}
      info={{
        plain: 'Dots are your results. The dotted line runs straight from your start to your target. It is a guide, because progress is rarely straight.',
        formula: 'Status: share of the way done, minus share of the time gone. Above +10 points is ahead, below −10 is behind',
        source: 'The forecast is a straight line through your results of the last 6 weeks. It needs at least 3.',
      }} />
  );
}
