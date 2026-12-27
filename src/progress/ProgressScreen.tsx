import { Ref, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Route } from '../app/route';
import { AppActions, AppData, NOT_SAVED } from '../app/types';
import { useUnit } from '../app/unit';
import { GoalFormPage } from '../goals/GoalFormPage';
import { GoalPage } from '../goals/GoalPage';
import { GoalsSection } from '../goals/GoalsSection';
import { titleOf } from '../goals/goalText';
import { useMessage } from '../log/hooks';
import { AskDialog, Choice, PAGE, TITLE, Toast, WIDE } from '../log/ui';
import { Catalog } from '../training/catalog';
import { BLANK_GOAL, changeMeasure, editGoal, GoalForm, goalFormIn } from '../training/goalForm';
import { activeGoals, GoalSource } from '../training/goals';
import { confirmed } from '../training/storage';
import { Goal } from '../training/workout';
import { LoadSection } from './LoadSection';
import { MusclesSection } from './MusclesSection';
import { RunningSection } from './RunningSection';
import { StrengthSection } from './StrengthSection';
import { WeightSection } from './WeightSection';

const SECTIONS = { muscles: 'Muscles', strength: 'Strength', weight: 'Weight', running: 'Running', load: 'Load', goals: 'Goals' };
type Section = keyof typeof SECTIONS;

export interface SectionProps {
  data: AppData;
  catalog: Catalog;
  today: string;
  actions: AppActions;
  onOpenExercise: (id: string) => void;
  onOpenWorkout: (id: string) => void;
}

export interface ProgressScreenHandle {
  /** Opens the form for a new goal, for this exercise when one is given. */
  newGoal: (exerciseId?: string) => void;
}

const GOALS: Route = { tab: 'Progress', view: 'goals' };
const FORM: Route = { tab: 'Progress', view: 'goal-form' };
const pageOf = (id: string): Route => ({ tab: 'Progress', view: 'goal', id });

export function ProgressScreen({ ref, route, go, back, ...rest }: Omit<SectionProps, 'onOpenWorkout'> & {
  ref?: Ref<ProgressScreenHandle>; route: Route; go: (route: Route) => void; back: (to: Route) => void;
}) {
  const { data, catalog, today, actions } = rest;
  const { goals, workouts, weights } = data;
  const unit = useUnit();
  const blank: GoalForm = { ...BLANK_GOAL, unit };
  const page = useRef<HTMLElement>(null);
  const [section, setSection] = useState<Section>('muscles');
  const [form, setForm] = useState<{ values: GoalForm; before: GoalForm } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [message, setMessage] = useMessage();
  const source = useMemo((): GoalSource => ({ workouts, weights, catalog }), [workouts, weights, catalog]);

  // A goal that is still being typed changes to the new unit too.
  useLayoutEffect(() => setForm(f => f && { values: goalFormIn(f.values, unit), before: goalFormIn(f.before, unit) }), [unit]);

  const active = route.tab === 'Progress';
  const wanted = !active ? section : route.view in SECTIONS ? route.view as Section : 'goals';
  if (wanted !== section) setSection(wanted);
  useEffect(() => { page.current?.scrollTo(0, 0); }, [section]);

  const inForm = active && route.view === 'goal-form';
  const goal = active && route.view === 'goal' ? goals.find(g => g.id === route.id) : undefined;
  const changed = !!form && JSON.stringify(form.values) !== JSON.stringify(form.before);

  const openForm = (values: GoalForm) => {
    const old = changed ? form : null;
    setForm({ values, before: values });
    setMessage(old && { text: 'Your unsaved goal was replaced', undo: () => setForm(old) });
    go(FORM);
  };
  const newGoal = (exerciseId?: string) => openForm(exerciseId
    ? changeMeasure(blank, { type: catalog.loadOf(exerciseId) === 'added' ? 'reps' : 'weight', exerciseId }, source) : blank);
  useImperativeHandle(ref, () => ({ newGoal }));

  const save = async (saved: Goal) => {
    if (saving) return;
    setSaving(true);
    try {
      await confirmed(() => actions.saveGoal(saved));
      setForm(null);
      setMessage({ text: 'Goal saved' });
      if (form?.values.id) back(pageOf(saved.id));
      else go(pageOf(saved.id));
    } catch {
      setMessage({ text: NOT_SAVED });
    } finally {
      setSaving(false);
    }
  };

  /** A change with one tap, which can be taken back. */
  const change = async (next: Goal, text: string, before: Goal) => {
    try {
      await confirmed(() => actions.saveGoal(next));
      setMessage({ text, undo: () => { confirmed(() => actions.saveGoal(before)).catch(() => setMessage({ text: NOT_SAVED })); } });
      return true;
    } catch {
      setMessage({ text: NOT_SAVED });
      return false;
    }
  };
  const finish = async (g: Goal) => { if (await change({ ...g, finishedDate: today }, 'Goal finished', g)) back(GOALS); };
  const reopen = (g: Goal) => {
    const { finishedDate, ...open } = g;
    if (g.type === 'weekly-km' && activeGoals(goals).some(other => other.type === 'weekly-km')) setMessage({ text: 'You already have a goal for kilometres every week' });
    else change(open, 'Goal continues', g);
  };
  const remove = async (g: Goal) => {
    setDeleting(null);
    try {
      await confirmed(() => actions.deleteGoal(g.id));
      setMessage({ text: 'Goal deleted' });
      back(GOALS);
    } catch {
      setMessage({ text: NOT_SAVED.replace('saved', 'deleted') });
    }
  };

  const props: SectionProps = { ...rest, onOpenWorkout: id => go({ tab: 'History', view: 'one', id }) };
  // All sections stay mounted, so a typed weight or a chosen exercise isn't lost.
  const pane = (name: Section) => (name === section ? 'flex flex-col gap-[1.125rem]' : 'hidden');

  return (
    <>
      {inForm && (
        <GoalFormPage form={form?.values ?? blank} goals={goals} source={source} today={today} saving={saving}
          onChange={values => setForm({ values, before: form?.before ?? blank })} onSave={save}
          onBack={() => { if (!changed) setForm(null); back(form?.values.id ? pageOf(form.values.id) : GOALS); }} />
      )}
      {goal && (
        <GoalPage key={goal.id} goal={goal} source={source} today={today} onBack={() => back(GOALS)} onEdit={() => openForm(editGoal(goal, unit))} onNew={() => newGoal()}
          onMove={endDate => 'endDate' in goal && change({ ...goal, endDate }, 'New date saved', goal)}
          onFinish={() => finish(goal)} onReopen={() => reopen(goal)} onDelete={() => setDeleting(goal)} />
      )}
      <main ref={page} className={inForm || goal ? 'hidden' : `${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6`}>
        <h1 className={TITLE}>Progress</h1>
        <div role="group" aria-label="Section" className="grid flex-none grid-cols-3 gap-1.5 sm:grid-cols-6">
          {(Object.keys(SECTIONS) as Section[]).map(name => (
            <Choice key={name} on={name === section} className="rounded-xl text-[0.9375rem]" onClick={() => go({ tab: 'Progress', view: name })}>{SECTIONS[name]}</Choice>
          ))}
        </div>
        <div className={pane('muscles')}><MusclesSection {...props} /></div>
        <div className={pane('strength')}><StrengthSection {...props} /></div>
        <div className={pane('weight')}>
          <WeightSection key={unit} weights={weights} goal={activeGoals(goals).find(g => g.type === 'body-weight')?.target} today={today} actions={actions} />
        </div>
        <div className={pane('running')}><RunningSection {...props} /></div>
        <div className={pane('load')}><LoadSection {...props} /></div>
        <div className={pane('goals')}>
          <GoalsSection goals={goals} source={source} today={today} onOpen={id => go(pageOf(id))} onNew={() => (changed ? go(FORM) : newGoal())} />
        </div>
      </main>
      {message && <Toast text={message.text} onUndo={message.undo && (() => { message.undo!(); setMessage(null); })} />}
      {deleting && (
        <AskDialog title="Delete this goal?" text={`${titleOf(deleting, catalog, unit)}. This can’t be undone. Your workouts stay as they are.`} yes="Delete goal"
          onYes={() => remove(deleting)} onNo={() => setDeleting(null)} />
      )}
      {/* Also asked after the phone's Back button, which leaves the form without a question. */}
      {active && !inForm && changed && (
        <AskDialog title="Keep your changes?" text="You changed this goal and didn’t save it." yes="Discard changes" no="Keep editing"
          onYes={() => setForm(null)} onNo={() => go(FORM)} />
      )}
    </>
  );
}
