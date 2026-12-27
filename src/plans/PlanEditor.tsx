import { useUnit } from '../app/unit';
import { fieldsOf } from '../log/format';
import { Message } from '../log/hooks';
import { BackTo, BottomBar, Button, CARD, Choice, FIELD, Icon, PAGE, TITLE, WIDE } from '../log/ui';
import { Catalog } from '../training/catalog';
import {
  addSet, Draft, DraftSet, Issue, lastSetsOf, moveExercise, NumberField, Removed, removeExercise, removeSet, undoRemove, updateSet,
} from '../training/draft';
import { showWeight } from '../training/units';
import { RunType, Workout } from '../training/workout';

const RUN_TYPES: RunType[] = ['Easy', 'Long', 'Interval', 'Tempo'];

export function PlanEditor({ draft, isNew, workouts, catalog, today, saving, issues, onChange, onMessage, onBack, onAdd, onSave }: {
  draft: Draft;
  isNew: boolean;
  workouts: Workout[];
  catalog: Catalog;
  today: string;
  saving: boolean;
  issues: Issue[];
  onChange: (change: (draft: Draft) => Draft) => void;
  onMessage: (message: Message) => void;
  onBack: () => void;
  onAdd: () => void;
  onSave: () => void;
}) {
  const unit = useUnit();
  const nameIssue = issues.find(i => i.field === 'name');
  const remove = (text: string, { draft: next, removed }: { draft: Draft; removed: Removed | null }) => {
    if (!removed) return;
    onChange(() => next);
    onMessage({ text, undo: () => onChange(d => undoRemove(d, removed)) });
  };

  return (
    <>
      <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-5 pb-6`}>
        <BackTo label="Plans" onClick={onBack} />
        <h1 className={TITLE}>{isNew ? 'New plan' : 'Edit plan'}</h1>
        <label className="flex flex-col gap-2 font-semibold">Plan name
          <input value={draft.name} maxLength={100} placeholder="For example Pull day" autoComplete="off" aria-invalid={!!nameIssue}
            onChange={e => { const { value } = e.target; onChange(d => ({ ...d, name: value })); }} className={`${FIELD} text-lg ${nameIssue ? 'border-danger!' : ''}`} />
          {nameIssue && <span role="alert" className="text-[0.9375rem] text-danger">{nameIssue.message}</span>}
        </label>
        {draft.exercises.length === 0
          ? <section className={CARD}><h2 className="text-lg font-bold">No exercises yet</h2><p className="text-dim">Add at least one exercise.</p></section>
          : <p className="text-[0.9375rem] text-dim">An empty weight is filled in from your last training.</p>}

        <div className="grid items-start gap-3 lg:grid-cols-2">
          {draft.exercises.map((e, index) => {
            const name = catalog.nameOf(e.exerciseId);
            const load = catalog.loadOf(e.exerciseId);
            const isRun = load === 'run';
            const { a, b, labelA, labelB } = fieldsOf(load, unit);
            const lastSets = lastSetsOf(workouts, e.exerciseId, today);
            const lastWarmUps = lastSets.filter(s => s.setType === 'Warm-up');
            const lastWork = lastSets.filter(s => s.setType !== 'Warm-up');
            let warmUps = 0;
            let work = 0;
            const input = (set: DraftSet, field: NumberField, label: string, placeholder = '–') => {
              const bad = issues.some(i => i.setId === set.id && i.field === field);
              return (
                <input inputMode={field === 'reps' || field === 'seconds' ? 'numeric' : 'decimal'} autoComplete="off" aria-label={label} aria-invalid={bad}
                  placeholder={placeholder} value={set[field]} onChange={ev => { const { value } = ev.target; onChange(d => updateSet(d, e.key, set.id, { [field]: value })); }}
                  className={`h-12 w-full min-w-0 rounded-[0.625rem] border-[1.5px] bg-field px-1 text-center text-[1.1875rem] font-bold placeholder:text-dim ${bad ? 'border-danger' : 'border-line'}`} />
              );
            };
            return (
              <section key={e.key} aria-label={name} className="flex min-w-0 flex-col gap-2 rounded-2xl bg-card p-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="min-w-0 text-lg font-bold wrap-anywhere">{name}</h2>
                  <div className="flex flex-none">
                    <Button look="icon" disabled={index === 0} aria-label={`Move ${name} up`} onClick={() => onChange(d => moveExercise(d, e.key, -1))}><Icon name="up" /></Button>
                    <Button look="icon" disabled={index === draft.exercises.length - 1} aria-label={`Move ${name} down`} onClick={() => onChange(d => moveExercise(d, e.key, 1))}><Icon name="down" /></Button>
                  </div>
                </div>
                <div aria-hidden="true" className={`grid ${isRun ? 'grid-cols-[2.75rem_1fr_2.75rem]' : 'grid-cols-[2.75rem_1fr_1fr_2.75rem]'} gap-1.5 text-center text-[0.8125rem] font-semibold text-dim`}>
                  <span>Set</span><span>{labelA}</span>{!isRun && <span>{labelB}</span>}<span />
                </div>
                {e.sets.map((set, i) => {
                  const warmUp = set.setType === 'Warm-up';
                  const number = warmUp ? ++warmUps : ++work;
                  const label = `${name}, set ${i + 1}`;
                  const last = isRun ? undefined : (warmUp ? lastWarmUps[number - 1] : lastWork[number - 1] ?? lastWork.at(-1))?.weight;
                  const errors = issues.filter(issue => issue.setId === set.id);
                  return (
                    <div key={set.id} className="flex flex-col gap-1.5">
                      <div className={`grid ${isRun ? 'grid-cols-[2.75rem_1fr_2.75rem]' : 'grid-cols-[2.75rem_1fr_1fr_2.75rem]'} items-center gap-1.5`}>
                        <button type="button" aria-label={`${label}: ${warmUp ? 'warm-up' : 'work set'}. Tap to change the type`}
                          onClick={() => onChange(d => updateSet(d, e.key, set.id, { setType: warmUp ? 'Work' : 'Warm-up' }))}
                          className={`h-12 rounded-[0.625rem] border-[1.5px] border-dashed border-line font-bold ${warmUp ? 'text-dim' : ''}`}>{warmUp ? 'W' : number}</button>
                        {input(set, a, `${label}, ${labelA}`, last ? showWeight(last, unit) : undefined)}
                        {!isRun && input(set, b, `${label}, ${labelB}`)}
                        <Button look="icon" className="text-dim" aria-label={`Delete ${label}`} onClick={() => remove('Set deleted', removeSet(draft, e.key, set.id))}><Icon name="bin" /></Button>
                      </div>
                      {errors.map(issue => <p key={issue.field} role="alert" className="ml-[3.125rem] text-sm font-semibold text-danger">{issue.message}</p>)}
                      {isRun && (
                        <div role="group" aria-label={`${label}, run type`} className="grid grid-cols-4 gap-1.5">
                          {RUN_TYPES.map(t => (
                            <Choice key={t} on={set.runType === t} className="rounded-[0.625rem] text-sm"
                              onClick={() => onChange(d => updateSet(d, e.key, set.id, { runType: set.runType === t ? undefined : t }))}>{t}</Choice>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="flex justify-between gap-3">
                  <Button look="text" className="font-bold! text-main" onClick={() => onChange(d => addSet(d, e.key))}>+ Add set</Button>
                  <Button look="text" className="text-sm font-medium! text-dim" onClick={() => remove(`${name} removed`, removeExercise(draft, e.key))}>Remove exercise</Button>
                </div>
              </section>
            );
          })}
        </div>
        <button type="button" onClick={onAdd} className="min-h-14 flex-none rounded-2xl border-[1.5px] border-dashed border-line font-bold">+ Add exercise</button>
      </main>
      <BottomBar><Button look="main" disabled={saving} onClick={onSave}>{saving ? 'Saving…' : 'Save plan'}</Button></BottomBar>
    </>
  );
}
