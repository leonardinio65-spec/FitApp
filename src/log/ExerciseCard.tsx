import React, { useState } from 'react';
import { useUnit } from '../app/unit';
import { CatalogExercise } from '../training/catalog';
import { DraftExercise, DraftSet, Issue, NumberField, parseSetsShortcut } from '../training/draft';
import { parseNumber, showWeight } from '../training/units';
import { SetType } from '../types';
import { LoggedSet, RunType } from '../training/workout';
import { describeSets, fieldsOf, formatPace, isChanged } from './format';
import { Button, Choice, FIELD, Icon } from './ui';

const NEXT_TYPE: Record<SetType, SetType> = { Work: 'Warm-up', 'Warm-up': 'Failure', Failure: 'Work' };
const RUN_TYPES: RunType[] = ['Easy', 'Long', 'Interval', 'Tempo'];

export interface CardActions {
  toggle: () => void;
  addSet: () => void;
  updateSet: (setId: string, change: Partial<Omit<DraftSet, 'id'>>) => void;
  removeSet: (setId: string) => void;
  /** False when the text can't be read. */
  quickEntry: (text: string) => boolean;
  move: (step: -1 | 1) => void;
  remove: () => void;
}

export const fieldId = (setId: string, field: NumberField) => `set-${setId}-${field}`;

/** Enter goes to the next field of the workout. */
function goToNextField(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const fields = [...e.currentTarget.closest('main')!.querySelectorAll('input')];
  const next = fields[fields.indexOf(e.currentTarget) + 1];
  if (next) next.focus();
  else e.currentTarget.blur();
}

export function ExerciseCard({ exercise, info, name, lastSets, open, isFirst, isLast, showRpe, issues, actions }: {
  exercise: DraftExercise;
  /** Missing for an exercise that was deleted in the old app. */
  info: CatalogExercise | undefined;
  name: string;
  lastSets: LoggedSet[];
  open: boolean;
  isFirst: boolean;
  isLast: boolean;
  showRpe: boolean;
  issues: Issue[];
  actions: CardActions;
}) {
  const unit = useUnit();
  const { sets } = exercise;
  const load = info?.load ?? (sets.some(s => s.distanceKm || s.minutes) ? 'run' : undefined);
  const isRun = load === 'run';
  const fields = fieldsOf(load, unit);
  const [quick, setQuick] = useState<string | null>(null);
  // Never hide values that are already filled in.
  const [more, setMore] = useState(() => sets.some(s => s.calories || s.elevationM));

  const lastOfKind = (warmUp: boolean) => lastSets.filter(s => (s.setType === 'Warm-up') === warmUp);
  const seen = { warm: 0, work: 0 };
  const rows = sets.map(set => {
    const warmUp = set.setType === 'Warm-up';
    const index = warmUp ? seen.warm++ : seen.work++;
    return { set, number: warmUp ? seen.warm : seen.work, before: lastOfKind(warmUp)[index] };
  });

  /** The first field of last time, as it is shown. */
  const beforeA = (before: LoggedSet | undefined) => {
    if (fields.a !== 'weight') return before?.[fields.a] as number | undefined;
    const kg = before && load === 'added' ? before.weight ?? 0 : before?.weight;
    return kg === undefined ? undefined : Number(showWeight(kg, unit));
  };

  const columns = showRpe ? 'grid-cols-[2.75rem_1fr_1fr_1fr_2.75rem]' : 'grid-cols-[2.75rem_1fr_1fr_2.75rem]';
  const exerciseIssue = issues.find(i => !i.setId);

  const input = (set: DraftSet, field: NumberField, label: string, options: { changed?: boolean; className?: string; placeholder?: string }) => {
    const issue = issues.find(i => i.setId === set.id && i.field === field);
    const frame = issue ? 'border-danger' : options.changed ? 'border-main text-main' : 'border-line';
    return (
      <input id={fieldId(set.id, field)} aria-label={label} aria-invalid={!!issue}
        aria-describedby={issue ? `set-${set.id}-error` : undefined}
        inputMode={field === 'reps' || field === 'seconds' ? 'numeric' : 'decimal'} autoComplete="off" enterKeyHint="next"
        placeholder={options.placeholder} value={set[field]}
        onChange={e => actions.updateSet(set.id, { [field]: e.target.value })} onKeyDown={goToNextField}
        className={`h-12 w-full min-w-0 rounded-[0.625rem] border-[1.5px] px-1 text-center placeholder:text-dim ${frame} ${options.className ?? 'bg-field text-[1.1875rem] font-bold'}`} />
    );
  };

  const header = (
    <div aria-hidden="true" className={`grid ${columns} gap-1.5 text-center text-[0.8125rem] font-semibold text-dim`}>
      <span>Set</span><span>{fields.labelA}</span><span>{fields.labelB}</span>{showRpe && <span>RPE</span>}<span />
    </div>
  );

  return (
    <section aria-label={name} className="min-w-0 rounded-2xl bg-card px-3 py-1">
      <button type="button" onClick={actions.toggle} aria-expanded={open} className="flex min-h-16 w-full items-center gap-2.5 py-2 text-left">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-lg leading-snug font-bold wrap-break-word">{name}</span>
          <span className="text-sm text-dim">
            {!open ? describeSets(load, sets, unit)
              : lastSets.length > 0 ? `Last time: ${describeSets(load, lastSets, unit)}` : 'First time, so nothing is filled in'}
          </span>
        </span>
        <Icon name={open ? 'open' : 'closed'} />
      </button>

      {open && (
        <div className="flex flex-col gap-2 pb-2">
          {sets.length > 0 && !isRun && header}

          {rows.map(({ set, number, before }) => {
            const label = `${name}, ${set.setType === 'Warm-up' ? 'warm-up' : 'set'} ${number}`;
            const errors = issues.filter(issue => issue.setId === set.id);
            const kind = { Work: 'work set', 'Warm-up': 'warm-up', Failure: 'failure set' }[set.setType];
            const kindLook = { Work: 'border-line', 'Warm-up': 'border-line text-dim', Failure: 'border-second text-second' }[set.setType];
            return (
              <div key={set.id} className="flex flex-col gap-1.5">
                {isRun && header}
                <div className={`grid ${columns} items-center gap-1.5`}>
                  <button type="button" aria-label={`${label}: ${kind}. Tap to change the type`}
                    onClick={() => actions.updateSet(set.id, { setType: NEXT_TYPE[set.setType] })}
                    className={`h-12 rounded-[0.625rem] border-[1.5px] border-dashed font-bold ${kindLook}`}>
                    {{ Work: number, 'Warm-up': 'W', Failure: 'F' }[set.setType]}
                  </button>
                  {input(set, fields.a, `${label}, ${fields.labelA}`, {
                    changed: isChanged(set[fields.a], beforeA(before)),
                    placeholder: load === 'added' || load === 'time' ? '0' : undefined,
                  })}
                  {input(set, fields.b, `${label}, ${fields.labelB}`, { changed: !isRun && isChanged(set[fields.b], before?.[fields.b] as number | undefined) })}
                  {showRpe && input(set, 'rpe', `${label}, RPE`, { placeholder: '–', className: 'text-[1.0625rem] font-medium' })}
                  <Button look="icon" className="h-12 text-dim" aria-label={`Delete ${label}`} onClick={() => actions.removeSet(set.id)}><Icon name="bin" /></Button>
                </div>
                {errors.length > 0 && (
                  <p id={`set-${set.id}-error`} role="alert" className="ml-[3.125rem] text-sm font-semibold text-danger">
                    {errors.map(e => <span key={e.field} className="block">{e.message}</span>)}
                  </p>
                )}
                {isRun && (
                  <div role="group" aria-label={`${label}, run type`} className="grid grid-cols-4 gap-1.5">
                    {RUN_TYPES.map(t => (
                      <Choice key={t} on={set.runType === t} className="rounded-[0.625rem] text-sm"
                        onClick={() => actions.updateSet(set.id, { runType: set.runType === t ? undefined : t })}>{t}</Choice>
                    ))}
                  </div>
                )}
                {isRun && <Pace set={set} />}
                {isRun && more && (
                  <div className="grid grid-cols-2 gap-2">
                    {([['calories', 'Calories'], ['elevationM', 'Elevation in metres']] as const).map(([field, text]) => (
                      <label key={field} className="flex flex-col gap-1 text-[0.8125rem] font-semibold text-dim">{text}
                        {input(set, field, `${label}, ${text}`, { placeholder: '–', className: 'bg-field text-[1.0625rem] text-ink' })}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {exerciseIssue
            ? <p role="alert" className="py-2 text-sm font-semibold text-danger">{exerciseIssue.message}</p>
            : sets.length === 0 && <p className="py-2 text-dim">No sets. Add one or remove the exercise.</p>}

          {quick !== null && (
            <QuickEntry text={quick} isTime={load === 'time'} onChange={setQuick}
              onUse={() => { if (actions.quickEntry(quick)) setQuick(null); }} />
          )}

          <div className="flex justify-between gap-2">
            <Button look="text" className="font-bold! text-main" onClick={actions.addSet}>+ Add set</Button>
            {isRun
              ? <Button look="text" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'More'}</Button>
              : <Button look="text" onClick={() => setQuick(quick === null ? '' : null)}>{quick === null ? 'Quick entry' : 'Close quick entry'}</Button>}
          </div>
          <div className="flex items-center gap-1 border-t border-line pt-1 text-dim">
            <Button look="icon" className="-ml-2.5" disabled={isFirst} aria-label={`Move ${name} up`} onClick={() => actions.move(-1)}><Icon name="up" /></Button>
            <Button look="icon" className="mr-auto" disabled={isLast} aria-label={`Move ${name} down`} onClick={() => actions.move(1)}><Icon name="down" /></Button>
            <Button look="text" className="text-sm font-medium!" onClick={actions.remove}>Remove exercise</Button>
          </div>
        </div>
      )}
    </section>
  );
}

function Pace({ set }: { set: DraftSet }) {
  const [km, minutes] = [parseNumber(set.distanceKm), parseNumber(set.minutes)];
  if (!(km > 0 && minutes > 0)) return null;
  return (
    <p className="text-sm text-dim">
      Pace {formatPace(minutes, km)} min per km{set.runType ? `, compared only with other ${set.runType.toLowerCase()} runs` : ''}.
    </p>
  );
}

function QuickEntry({ text, isTime, onChange, onUse }: { text: string; isTime: boolean; onChange: (text: string) => void; onUse: () => void }) {
  const unit = useUnit();
  const amountUnit = isTime ? 'seconds' : 'reps';
  const example = isTime ? '3 x 60' : unit === 'kg' ? '3 x 8 x 60' : '3 x 8 x 135';
  const read = parseSetsShortcut(text, isTime ? 'time' : 'total', unit);
  const amount = read && (isTime ? read[0].seconds : read[0].reps);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-app p-3">
      <label className="flex flex-col gap-1.5 text-[0.9375rem] font-semibold">Sets × {amountUnit} × {unit}
        <input autoFocus autoComplete="off" value={text} placeholder={example} onChange={e => onChange(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') onUse(); }} className={`${FIELD} text-[1.1875rem] font-bold`} />
      </label>
      <span aria-live="polite" className={`text-sm ${read || !text ? 'text-dim' : 'text-danger'}`}>
        {read
          ? `${read.length} ${read.length === 1 ? 'set' : 'sets'} of ${amount} ${amountUnit}${read[0].weight ? ` with ${read[0].weight} ${unit}` : ''}. Warm-ups stay.`
          : `Type it like ${example}`}
      </span>
      <button type="button" disabled={!read} onClick={onUse} className="min-h-12 rounded-xl border-[1.5px] border-ink font-bold disabled:border-line disabled:text-dim">Use these sets</button>
    </div>
  );
}
