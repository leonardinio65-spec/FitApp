import { useUnit } from '../app/unit';
import { formatLongDay } from '../log/format';
import { Button, CARD, Icon } from '../log/ui';
import { activeGoals, GoalSource } from '../training/goals';
import { Goal } from '../training/workout';
import { StatusMark, summaryOf } from './GoalParts';
import { titleOf } from './goalText';

export function GoalsSection({ goals, source, today, onOpen, onNew }: {
  goals: Goal[];
  source: GoalSource;
  today: string;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const unit = useUnit();
  const active = activeGoals(goals);
  const finished = goals.filter(g => g.finishedDate).sort((a, b) => b.finishedDate!.localeCompare(a.finishedDate!));

  return (
    <>
      {active.length === 0 && (
        <section className={CARD}>
          <h2 className="text-lg font-bold">No goals yet</h2>
          <p className="text-dim">A goal has a start, a target and a date. The app shows how much is left and if you are on the way.</p>
        </section>
      )}
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        {active.map(goal => {
          const { title, now, left, way, status, when } = summaryOf(goal, source, today, unit);
          return (
            <button type="button" key={goal.id} onClick={() => onOpen(goal.id)} className={`${CARD} gap-2! text-left`}>
              <span className="flex items-center justify-between gap-3 text-lg font-bold wrap-anywhere">{title}<Icon name="next" /></span>
              <span className="flex flex-wrap items-baseline gap-x-2.5"><span className="text-[1.75rem] leading-tight font-extrabold">{now}</span><span className="font-semibold">{left}</span></span>
              <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-field"><span className="block h-full rounded-full bg-main" style={{ width: `${Math.max(2, way * 100)}%` }} /></span>
              <span className="flex flex-wrap justify-between gap-x-3 gap-y-1"><StatusMark status={status} /><span className="text-[0.9375rem] text-dim">{when}</span></span>
            </button>
          );
        })}
      </div>
      <Button look="outline" className="flex-none border-dashed!" onClick={onNew}>+ New goal</Button>
      {finished.length > 0 && (
        <section className={`${CARD} gap-1!`}>
          <h2 className="text-lg font-bold">Finished goals</h2>
          {finished.map(goal => (
            <button type="button" key={goal.id} onClick={() => onOpen(goal.id)} className="flex min-h-14 items-center justify-between gap-3 border-t border-line text-left">
              <span className="font-semibold wrap-anywhere">{titleOf(goal, source.catalog, unit)}</span>
              <span className="flex-none text-sm text-dim">{formatLongDay(goal.finishedDate!)}</span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
