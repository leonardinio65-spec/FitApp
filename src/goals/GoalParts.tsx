import { formatLongDay } from '../log/format';
import { Icon } from '../log/ui';
import { GoalSource, GoalStatus, progressOf, weeklyProgress } from '../training/goals';
import { Unit } from '../training/units';
import { Goal } from '../training/workout';
import { showValue, titleOf, withUnit } from './goalText';

const STATUS: Record<GoalStatus, { text: string; icon: 'check' | 'up' | 'down' | 'dash'; colour: string }> = {
  'on-track': { text: 'On track', icon: 'check', colour: 'text-ink' },
  ahead: { text: 'Ahead', icon: 'up', colour: 'text-main' },
  behind: { text: 'Behind', icon: 'down', colour: 'text-second' },
  reached: { text: 'Reached', icon: 'check', colour: 'text-main' },
  few: { text: 'Not enough results yet', icon: 'dash', colour: 'text-dim' },
  'this-week': { text: 'This week', icon: 'dash', colour: 'text-dim' },
};

/** Never colour alone: the word and the icon say the same. */
export function StatusMark({ status }: { status: GoalStatus }) {
  const { text, icon, colour } = STATUS[status];
  return <span className={`flex items-center gap-1.5 font-bold ${colour}`}><Icon name={icon} className="size-4.5" />{text}</span>;
}

/** The words and numbers that the list, the page and the start page share. */
export function summaryOf(goal: Goal, source: GoalSource, today: string, unit: Unit) {
  const { type, target } = goal;
  const title = titleOf(goal, source.catalog, unit);
  if (goal.type === 'weekly-km') {
    const { now, left, way, status } = weeklyProgress(target, source, goal.finishedDate ?? today);
    return {
      title, way, status, now: showValue(type, now, unit), left: status === 'reached' ? 'Target reached' : `${withUnit(type, left, unit)} left`,
      levels: 0, levelsDone: 0, level: 'Until Sunday', when: 'Starts again every Monday',
    };
  }
  const { now, left, way, status, levels, levelsDone, nextLevel } = progressOf(goal, source, today);
  return {
    title, way, status, levels, levelsDone, now: showValue(type, now, unit), left: status === 'reached' ? 'Target reached' : `${withUnit(type, left, unit)} left`,
    level: `Level ${levelsDone} of ${levels} done${nextLevel === null ? '' : `, next at ${withUnit(type, nextLevel, unit)}`}`,
    when: `${goal.endDate < today ? 'Ended' : 'Until'} ${formatLongDay(goal.endDate)}`,
  };
}
export type GoalSummary = ReturnType<typeof summaryOf>;

/** The big number, the level bar and the status. */
export const GoalNumbers = ({ summary: { now, left, levels, levelsDone, level, status }, big = false }: { summary: GoalSummary; big?: boolean }) => (
  <>
    <p className="flex flex-wrap items-baseline gap-x-2.5">
      <span className={`leading-tight font-extrabold ${big ? 'text-[2.75rem]' : 'text-[1.75rem]'}`}>{now}</span>
      <span className={`font-semibold ${big ? 'text-lg' : ''}`}>{left}</span>
    </p>
    {levels > 0 && (
      <span aria-hidden="true" className="flex gap-1">
        {Array.from({ length: levels }, (_, i) => <span key={i} className={`flex-1 rounded ${big ? 'h-3' : 'h-2'} ${i < levelsDone ? 'bg-main' : 'bg-field'}`} />)}
      </span>
    )}
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
      <span className="text-dim">{level}</span>
      <StatusMark status={status} />
    </div>
  </>
);
