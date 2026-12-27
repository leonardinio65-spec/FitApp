import { useState } from 'react';
import { Catalog } from '../training/catalog';
import { addSet, applyShortcut, Draft, Issue, moveExercise, Removed, removeExercise, removeSet, updateSet } from '../training/draft';
import { lastSetsOf } from '../training/draft';
import { Workout } from '../training/workout';
import { ExerciseCard } from './ExerciseCard';
import { dayBefore, plural } from './format';
import { Button, Choice, Icon, PAGE } from './ui';

export function WorkoutView({ draft, workouts, catalog, today, showRpe, online, stored, keyboardOpen, issues, openKeys, showTips, isEdit, ...on }: {
  draft: Draft;
  workouts: Workout[];
  catalog: Catalog;
  today: string;
  showRpe: boolean;
  online: boolean;
  /** False when this browser can't keep the unfinished workout. */
  stored: boolean;
  keyboardOpen: boolean;
  issues: Issue[];
  openKeys: string[];
  showTips: boolean;
  /** Changing a workout that was saved before. */
  isEdit: boolean;
  onChange: (change: (draft: Draft) => Draft) => void;
  onRemoved: (text: string, removed: Removed) => void;
  onToggle: (key: string) => void;
  onHideTips: () => void;
  onBack: () => void;
  onAdd: () => void;
  onDiscard: () => void;
  onFinish: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const empty = draft.exercises.length === 0;
  const others = workouts.filter(w => w.id !== draft.id);
  const workSets = draft.exercises.flatMap(e => e.sets)
    .filter(s => s.setType !== 'Warm-up' && (s.weight || s.reps || s.seconds || s.distanceKm || s.minutes)).length;
  const messageFor = (field: Issue['field']) => issues.find(i => i.field === field && !i.exerciseKey)?.message;

  const remove = (text: string, result: { draft: Draft; removed: Removed | null }) => {
    if (!result.removed) return;
    on.onChange(() => result.draft);
    on.onRemoved(text, result.removed);
  };

  return (
    <>
      <header className="flex flex-col gap-2.5 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <Button look="icon" className="-ml-3" aria-label="Back" onClick={on.onBack}><Icon name="back" className="size-6" /></Button>
          <input aria-label="Workout name" maxLength={100} value={draft.name} onChange={e => on.onChange(d => ({ ...d, name: e.target.value }))}
            className="h-11 min-w-0 flex-1 bg-transparent text-[1.625rem] font-extrabold" />
          <Button look="icon" className="-mr-2.5" aria-label="More options" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name="more" className="size-6" /></Button>
        </div>
        {messageFor('name') && <p role="alert" className="text-sm font-semibold text-danger">{messageFor('name')}</p>}
        {menu && (
          <button type="button" onClick={() => { setMenu(false); on.onDiscard(); }} className="min-h-12 rounded-xl border-[1.5px] border-danger font-bold text-danger">
            {isEdit ? 'Discard changes' : 'Discard workout'}
          </button>
        )}
        <div className="flex max-w-[28.75rem] gap-2">
          {([['Today', today], ['Yesterday', dayBefore(today)]] as const).map(([label, day]) => (
            <Choice key={label} on={draft.date === day} className="rounded-xl px-3.5 text-[0.9375rem]" onClick={() => on.onChange(d => ({ ...d, date: day }))}>{label}</Choice>
          ))}
          <input type="date" aria-label="Training date" max={today} value={draft.date}
            onChange={e => { const { value } = e.target; if (value) on.onChange(d => ({ ...d, date: value })); }}
            className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-line bg-card px-2 text-[0.9375rem]" />
        </div>
        {(messageFor('date') || draft.date > today) && (
          <p role="alert" className="text-sm font-semibold text-danger">{messageFor('date') ?? 'The date is in the future'}</p>
        )}
        {!online && (
          <p role="status" className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-danger"><Icon name="offline" /></span>
            {stored ? 'Offline. Your workout is kept on this device.' : 'Offline. Keep this page open until you can save.'}
          </p>
        )}
        {online && !stored && (
          <p role="status" className="text-sm font-semibold text-danger">This browser can’t keep an unfinished workout. Save it before you close the page.</p>
        )}
      </header>

      <main className={`${PAGE} gap-3 pt-3.5 pb-6`}>
        {empty && (
          <div className="flex flex-col gap-1.5 px-3 pt-12 pb-6 text-center">
            <span className="text-xl font-bold">What did you train?</span>
            <span className="text-dim">Add your first exercise. Weight and reps from last time are filled in.</span>
          </div>
        )}
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {draft.exercises.map((e, i) => {
            const name = catalog.nameOf(e.exerciseId);
            const info = catalog.get(e.exerciseId);
            return (
              <ExerciseCard key={e.key} exercise={e} info={info} name={name} showRpe={showRpe}
                lastSets={lastSetsOf(others, e.exerciseId, draft.date)} open={openKeys.includes(e.key)}
                isFirst={i === 0} isLast={i === draft.exercises.length - 1} issues={issues.filter(issue => issue.exerciseKey === e.key)}
                actions={{
                  toggle: () => on.onToggle(e.key),
                  addSet: () => on.onChange(d => addSet(d, e.key)),
                  updateSet: (id, change) => on.onChange(d => updateSet(d, e.key, id, change)),
                  removeSet: id => remove('Set deleted', removeSet(draft, e.key, id)),
                  quickEntry: text => {
                    const result = applyShortcut(draft, e.key, text, info?.load ?? 'added');
                    if (result) remove('Sets replaced', result);
                    return result !== null;
                  },
                  move: step => on.onChange(d => moveExercise(d, e.key, step)),
                  remove: () => remove(`${name} removed`, removeExercise(draft, e.key)),
                }} />
            );
          })}
        </div>
        <button type="button" onClick={on.onAdd} className="min-h-14 flex-none rounded-2xl border-[1.5px] border-dashed border-line font-bold">+ Add exercise</button>
        {showTips && !empty && (
          <div className="flex flex-col gap-1.5 text-sm text-dim">
            <p><b className="text-main">Numbers with a coloured frame</b> are different from last time.</p>
            {showRpe && <p><b className="text-ink">RPE</b> is how hard the set was. 10 means no reps left, 8 means about two left. You can leave it empty.</p>}
            <p><b className="text-ink">Set number:</b> tap it to change the set to warm-up (W) or failure (F). Failure means you could not do one more rep.</p>
            <Button look="link" className="self-start font-bold! text-ink" onClick={on.onHideTips}>Got it, hide this</Button>
          </div>
        )}
      </main>

      {!keyboardOpen && (
        <footer className="flex justify-end border-t border-line px-4 pt-2.5 pb-4">
          <Button look="main" className="w-full lg:max-w-[26.25rem]" disabled={empty} onClick={on.onFinish}>
            {workSets > 0 ? `Finish, ${plural(workSets, 'work set')}` : 'Finish'}
          </Button>
        </footer>
      )}
    </>
  );
}
