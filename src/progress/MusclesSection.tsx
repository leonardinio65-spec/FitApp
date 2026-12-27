import { useMemo, useState } from 'react';
import { NOT_SAVED } from '../app/types';
import { BodyMap } from '../charts/BodyMap';
import { CardHead } from '../charts/ChartCard';
import { formatDay, formatNumber, formatShortDay, plural } from '../log/format';
import { useMessage } from '../log/hooks';
import { Button, CARD, Icon, Toast } from '../log/ui';
import { addDays } from '../training/bodyWeight';
import { Muscle, MUSCLES } from '../training/exerciseLibrary';
import { confirmed } from '../training/storage';
import { levelOf, mondayOf, MuscleLevel, summariseWeek } from '../training/summary';
import type { SectionProps } from './ProgressScreen';

const LEVELS: Record<MuscleLevel, { text: string; fill: string }> = {
  none: { text: 'None', fill: 'var(--color-card)' },
  low: { text: 'Under 50% of the target', fill: 'var(--color-level-1)' },
  half: { text: '50 to 99%', fill: 'var(--color-level-2)' },
  reached: { text: '100 to 150%', fill: 'var(--color-main)' },
  'far-above': { text: 'Above 150%', fill: 'stripes' },
  'no-target': { text: 'No target', fill: 'var(--color-no-target)' },
};
const MOST_SETS = 40;

const Swatch = ({ level }: { level: MuscleLevel }) => {
  const { fill } = LEVELS[level];
  return (
    <span aria-hidden="true" className={`size-4 flex-none rounded border-[1.5px] ${level === 'none' ? 'border-dim' : 'border-transparent'}`} style={{
      background: fill === 'stripes' ? 'repeating-linear-gradient(135deg, var(--color-stripe-light) 0 3px, var(--color-stripe-dark) 3px 5px) border-box' : `${fill} border-box`,
    }} />
  );
};

export function MusclesSection({ data: { workouts, profile }, catalog, today, actions }: SectionProps) {
  const [weeksAgo, setWeeksAgo] = useState(0);
  const [chosen, setChosen] = useState<Muscle | null>(null);
  /** Shown at once, while the change is still being saved. */
  const [pending, setPending] = useState<Partial<Record<Muscle, number>> | null>(null);
  const [message, setMessage] = useMessage();

  const monday = addDays(mondayOf(today), -7 * weeksAgo);
  const sunday = addDays(monday, 6);
  const { muscles, days } = useMemo(() => summariseWeek(workouts, catalog, monday), [workouts, catalog, monday]);
  const isFirstWeek = !workouts.some(w => w.date < monday);

  const targets = pending ?? profile.muscleTargets ?? {};
  const setsOf = (m: Muscle) => muscles[m] ?? 0;
  const level = (m: Muscle) => levelOf(setsOf(m), targets[m]);
  const withTarget = MUSCLES.filter(m => targets[m]);
  const reached = withTarget.filter(m => setsOf(m) >= targets[m]!).length;
  const farAbove = MUSCLES.filter(m => level(m) === 'far-above');
  const shownLevels = (Object.keys(LEVELS) as MuscleLevel[]).filter(l => (
    l === 'none' || (l === 'no-target' ? MUSCLES.some(m => level(m) === l) : withTarget.length > 0)));

  const pick = (m: Muscle) => setChosen(m === chosen ? null : m);
  const changeTarget = async (m: Muscle, by: number) => {
    const { [m]: old = 0, ...others } = targets;
    const target = Math.min(MOST_SETS, Math.max(0, old + by));
    const next = target > 0 ? { ...others, [m]: target } : others;
    setPending(next);
    try {
      await confirmed(() => actions.updateProfile({ muscleTargets: next }));
    } catch {
      setMessage({ text: NOT_SAVED });
    } finally {
      // A later tap has its own answer to wait for.
      setPending(now => (now === next ? null : now));
    }
  };

  /** The exercises behind the number of the chosen muscle. */
  const sources = chosen === null ? [] : workouts.filter(w => w.date >= monday && w.date <= sunday).flatMap(w =>
    [...new Set(w.sets.map(s => s.exerciseId))].flatMap(id => {
      const exercise = catalog.get(id);
      const count = w.sets.filter(s => s.exerciseId === id && s.setType !== 'Warm-up').length;
      const isMain = exercise?.main.includes(chosen);
      if (!exercise || count === 0 || (!isMain && !exercise.helpers.includes(chosen))) return [];
      return [{ key: w.id + id, name: exercise.name, text: `${formatDay(w.date, today)}, ${plural(count, 'set')}${isMain ? '' : ' as a helper'}`, value: isMain ? count : count / 2 }];
    }));

  return (
    <>
      <div className="flex items-center justify-between">
        <Button look="icon" className="rounded-xl bg-card" aria-label="Previous week" disabled={isFirstWeek} onClick={() => setWeeksAgo(weeksAgo + 1)}><Icon name="back" /></Button>
        <p aria-live="polite" className="flex flex-col text-center">
          <b>{weeksAgo === 0 ? 'This week' : weeksAgo === 1 ? 'Last week' : `${weeksAgo} weeks ago`}</b>
          <span className="text-sm text-dim">{formatShortDay(monday)} to {formatShortDay(sunday)}</span>
        </p>
        <Button look="icon" className="rounded-xl bg-card" aria-label="Next week" disabled={weeksAgo === 0} onClick={() => setWeeksAgo(weeksAgo - 1)}><Icon name="next" /></Button>
      </div>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3.5">
          <section className={CARD}>
            <CardHead title={withTarget.length > 0 ? `${reached} of ${withTarget.length} targets reached` : 'Sets per muscle'} info={{
              plain: 'How many work sets each muscle got this week. Warm-ups don’t count.', formula: 'Main muscle = 1 set, helper muscle = 0.5 set',
              source: 'An analysis of 67 training studies (preprint) supports counting helpers as half. The target is your own choice.',
            }} />
            {days === 0 && <p className="text-dim">No training in this week. Rest is part of training too.</p>}
            <BodyMap className="max-w-[26rem]" label="The list of all muscles has the same numbers." onPick={pick} lookOf={m => (
              { fill: LEVELS[level(m)].fill, stroke: level(m) === 'none' ? 'var(--color-dim)' : 'var(--color-app)', chosen: m === chosen })} />
            <p className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">{shownLevels.map(l => <span key={l} className="flex items-center gap-2"><Swatch level={l} />{LEVELS[l].text}</span>)}</p>
            <p className="text-sm text-dim">Tap a muscle to see its sets{withTarget.length === 0 && ' and set a target'}.</p>
          </section>
          {farAbove.length > 0 && (
            <p className="rounded-[0.875rem] bg-card px-3.5 py-3">
              {farAbove.map(m => `${m}: ${formatNumber(setsOf(m))} of ${targets[m]}`).join(', ')}. That is far above your target. You can raise the target if you want this much.
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          {chosen && (
            <section aria-label={chosen} className={`${CARD} border-[1.5px] border-ink`}>
              <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{chosen}</h2><span className="font-bold">{LEVELS[level(chosen)].text}</span></div>
              <p className="font-semibold"><span className="text-[2rem] leading-tight font-extrabold">{formatNumber(setsOf(chosen))}</span> {targets[chosen] ? `of ${plural(targets[chosen], 'set')}` : 'sets'}</p>
              {sources.length === 0 && <p className="text-dim">No sets for this muscle in this week.</p>}
              {sources.map(s => (
                <div key={s.key} className="flex justify-between gap-3 border-t border-line pt-2">
                  <span className="flex flex-col">{s.name}<span className="text-sm text-dim">{s.text}</span></span><b>{formatNumber(s.value)}</b>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <span className="font-semibold">Target per week</span>
                <span className="flex items-center gap-1.5">
                  <Button look="icon" className="rounded-xl bg-field text-xl font-bold" aria-label="One set less" disabled={!targets[chosen]} onClick={() => changeTarget(chosen, -1)}>−</Button>
                  <span aria-live="polite" className="min-w-18 text-center font-semibold">{targets[chosen] ? plural(targets[chosen], 'set') : 'No target'}</span>
                  <Button look="icon" className="rounded-xl bg-field text-xl font-bold" aria-label="One set more" disabled={targets[chosen] === MOST_SETS} onClick={() => changeTarget(chosen, 1)}>+</Button>
                </span>
              </div>
            </section>
          )}
          <section className={`${CARD} gap-1!`}>
            <h2 className="text-lg font-bold">All muscles</h2>
            <ul>
              {MUSCLES.map(m => (
                <li key={m}>
                  <button type="button" aria-pressed={m === chosen} onClick={() => pick(m)} className="flex min-h-12 w-full items-center gap-2.5 border-t border-line text-left">
                    <Swatch level={level(m)} /><span className="flex-1 font-semibold">{m}</span>
                    <span><b>{formatNumber(setsOf(m))}</b>{targets[m] && <span className="text-dim"> of {targets[m]}</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      {message && <Toast text={message.text} />}
    </>
  );
}
