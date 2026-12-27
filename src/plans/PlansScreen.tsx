import { Ref, useEffect, useImperativeHandle, useLayoutEffect, useState } from 'react';
import { Route } from '../app/route';
import { AppActions, NOT_SAVED } from '../app/types';
import { useUnit } from '../app/unit';
import { plural } from '../log/format';
import { useMessage } from '../log/hooks';
import { PickerView } from '../log/PickerView';
import { AskDialog, BackTo, BottomBar, Button, CARD, PAGE, TITLE, Toast, WIDE } from '../log/ui';
import { Catalog } from '../training/catalog';
import { Draft, draftIn } from '../training/draft';
import { addToPlan, copyPlan, editPlan, finishPlan, newPlan, planFromWorkout } from '../training/plan';
import { confirmed } from '../training/storage';
import { CustomExercise, Plan, Workout } from '../training/workout';
import { PlanEditor } from './PlanEditor';
import { ShareDialog } from './SharePlan';

export interface PlansScreenHandle {
  /** Opens a new plan with the exercises and sets of a workout. */
  openFrom: (workout: Workout) => void;
}

const START: Route = { tab: 'Log', view: 'start' };
const LIST: Route = { tab: 'Log', view: 'plans' };
const EDIT: Route = { tab: 'Log', view: 'plan-edit' };

/** What was typed, without the ids, to see whether anything changed. */
const contentOf = (d: Draft) => JSON.stringify([d.name, d.exercises.map(e => [e.exerciseId, e.sets.map(({ id, ...set }) => set)])]);

interface Editing { draft: Draft; isNew: boolean; before: string }

export function PlansScreen({ ref, active, view, go, back, plans, exercises, workouts, catalog, today, actions, onStart, onNewExercise }: {
  ref?: Ref<PlansScreenHandle>;
  active: boolean;
  view: string;
  go: (route: Route) => void;
  back: (to: Route) => void;
  plans: Plan[];
  /** Own exercises, which travel with a shared plan. */
  exercises: CustomExercise[];
  workouts: Workout[];
  catalog: Catalog;
  today: string;
  actions: AppActions;
  onStart: (plan: Plan) => void;
  onNewExercise: () => void;
}) {
  const unit = useUnit();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [showIssues, setShowIssues] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [sharing, setSharing] = useState<Plan | null>(null);
  const [message, setMessage] = useMessage();

  const changed = !!editing && contentOf(editing.draft) !== editing.before;
  const change = (fn: (d: Draft) => Draft) => setEditing(e => e && { ...e, draft: fn(e.draft) });

  // Every plan is opened in kg, and one that is still being edited stays when the unit changes.
  useLayoutEffect(() => {
    if (!editing || (editing.draft.unit ?? 'kg') === unit) return;
    const draft = draftIn(editing.draft, unit);
    setEditing({ ...editing, draft, before: changed ? editing.before : contentOf(draft) });
  }, [editing, changed, unit]);
  // A removed set still has the old unit.
  useEffect(() => setMessage(null), [unit, setMessage]);

  const open = (draft: Draft, isNew: boolean, before = contentOf(draft)) => {
    const old = changed ? editing : null;
    setEditing({ draft, isNew, before });
    setShowIssues(false);
    setMessage(old && { text: 'Your unsaved plan was replaced', undo: () => setEditing(old) });
    go(EDIT);
  };
  useImperativeHandle(ref, () => ({ openFrom: w => open(planFromWorkout(w), true, '') }));

  const save = async () => {
    if (!editing || saving) return;
    const { plan, issues } = finishPlan(editing.draft, catalog.loadOf);
    if (!plan) {
      setShowIssues(true);
      setMessage({ text: issues.some(i => i.setId) ? 'Some numbers can’t be read' : issues[0].message });
      return;
    }
    setSaving(true);
    try {
      await confirmed(() => actions.savePlan(plan));
      setEditing(null);
      setMessage({ text: 'Plan saved' });
      back(LIST);
    } catch {
      setMessage({ text: NOT_SAVED });
    } finally {
      setSaving(false);
    }
  };

  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await confirmed(action);
      setMessage({ text: done });
    } catch {
      setMessage({ text: NOT_SAVED });
    }
  };

  const inEditor = view === 'plan-edit' || view === 'plan-pick';
  return (
    <>
      {view === 'plan-pick' && editing ? (
        <PickerView catalog={catalog} workouts={workouts} date={today} usedIds={editing.draft.exercises.map(e => e.exerciseId)}
          onCancel={() => back(EDIT)} onNewExercise={onNewExercise}
          onPick={id => { change(d => addToPlan(d, id, workouts, today)); back(EDIT); }} />
      ) : inEditor && editing ? (
        <PlanEditor draft={editing.draft} isNew={editing.isNew} workouts={workouts} catalog={catalog} today={today} saving={saving}
          issues={showIssues ? finishPlan(editing.draft, catalog.loadOf).issues : []} onChange={change} onMessage={setMessage}
          onBack={() => { if (!changed) setEditing(null); back(LIST); }} onAdd={() => go({ tab: 'Log', view: 'plan-pick' })} onSave={save} />
      ) : (
        <>
          <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-5 pb-6`}>
            <BackTo label="Log training" onClick={() => back(START)} />
            <h1 className={TITLE}>Plans</h1>
            {plans.length === 0 && (
              <section className={CARD}>
                <h2 className="text-lg font-bold">No plans yet</h2>
                <p className="text-dim">A plan is a list of exercises you do often, such as Pull day. You can also open a workout in History and press “Save as plan”.</p>
              </section>
            )}
            <div className="grid items-start gap-3 lg:grid-cols-2">
              {plans.map(p => {
                const sets = p.items.reduce((n, i) => n + i.sets.filter(s => s.setType !== 'Warm-up').length, 0);
                return (
                  <section key={p.id} className={CARD}>
                    <h2 className="text-lg font-bold wrap-anywhere">{p.name}</h2>
                    <p className="text-dim">{p.items.map(i => catalog.nameOf(i.exerciseId)).join(', ')}</p>
                    <p className="text-sm text-dim">{plural(p.items.length, 'exercise')}{sets > 0 && `, ${plural(sets, 'work set')}`}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" aria-label={`Start ${p.name}`} onClick={() => onStart(p)} className="min-h-11 rounded-xl bg-ink text-[0.9375rem] font-bold text-app">Start</button>
                      <Button look="small" aria-label={`Edit ${p.name}`} onClick={() => open(editPlan(p), false)}>Edit</Button>
                      <Button look="small" aria-label={`Duplicate ${p.name}`} onClick={() => run(() => actions.savePlan(copyPlan(p)), `${p.name} copied`)}>Duplicate</Button>
                      <Button look="small" aria-label={`Share ${p.name}`} onClick={() => setSharing(p)}>Share</Button>
                      <Button look="small" aria-label={`Delete ${p.name}`} className="col-span-2 border-danger! text-danger" onClick={() => setDeleting(p)}>Delete</Button>
                    </div>
                  </section>
                );
              })}
            </div>
          </main>
          <BottomBar><Button look="main" onClick={() => open(newPlan(), true)}>+ New plan</Button></BottomBar>
        </>
      )}

      {message && <Toast text={message.text} onUndo={message.undo && (() => { message.undo!(); setMessage(null); })} />}
      {sharing && <ShareDialog plan={sharing} catalog={catalog} own={exercises} onClose={() => setSharing(null)} />}
      {deleting && (
        <AskDialog title={`Delete ${deleting.name}?`} text="This can’t be undone. Your saved workouts stay as they are." yes="Delete plan"
          onYes={() => { setDeleting(null); run(() => actions.deletePlan(deleting.id), `${deleting.name} deleted`); }} onNo={() => setDeleting(null)} />
      )}
      {/* Also asked after the phone's Back button, which leaves the editor without a question. */}
      {active && !inEditor && changed && (
        <AskDialog title="Keep your changes?" text="You changed this plan and didn’t save it." yes="Discard changes" no="Keep editing"
          onYes={() => setEditing(null)} onNo={() => go(EDIT)} />
      )}
    </>
  );
}
