import '@fontsource-variable/archivo/index.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildCatalog } from '../training/catalog';
import {
  addExercise, Draft, editWorkout, finishDraft, Issue, repeatWorkout, startEmpty, startFromPlan, undoRemove,
} from '../training/draft';
import { clearDraft, keepDraft, loadDraft } from '../training/storage';
import { byNewest, CustomExercise, Plan, Workout } from '../training/workout';
import { fieldId } from './ExerciseCard';
import { FinishView } from './FinishView';
import { countWorkSets, dayOf } from './format';
import { useKeyboardOpen, useMessage, useOnline, useViewHistory } from './hooks';
import { PickerView } from './PickerView';
import { SavedView } from './SavedView';
import { StartView } from './StartView';
import { AskDialog, Toast } from './ui';
import { WorkoutView } from './WorkoutView';

type View = 'start' | 'workout' | 'pick' | 'finish' | 'saved';

/** Without a connection the database waits instead of failing, so the wait has a limit. */
const SAVE_TIMEOUT_MS = 15_000;

/** These are asked on the finish screen. Everything else is fixed in the list of sets. */
const FINISH_FIELDS: Issue['field'][] = ['durationMin', 'note'];

export interface LogScreenProps {
  uid: string;
  workouts: Workout[];
  plans: Plan[];
  customExercises?: CustomExercise[];
  hiddenExercises?: string[];
  showRpe?: boolean;
  /** Must resolve only when the server has confirmed. Saving the same id again replaces the workout. */
  onSave: (workout: Workout) => Promise<unknown>;
  /** Shown on the start screen until the settings screen exists. */
  onLogOut?: () => void;
}

const isWide = () => window.matchMedia('(min-width: 64rem)').matches;

export function LogScreen({ uid, workouts: unsorted, plans, customExercises, hiddenExercises, showRpe = true, onSave, onLogOut }: LogScreenProps) {
  const { view, go, back } = useViewHistory<View>('start');
  const [draft, setDraft] = useState<Draft | null>(() => loadDraft(uid));
  const [stored, setStored] = useState(true);
  const [saved, setSaved] = useState<Workout | null>(null);
  const [openKeys, setOpenKeys] = useState<string[]>(() => draft?.exercises.slice(0, 1).map(e => e.key) ?? []);
  const [showIssues, setShowIssues] = useState(false);
  const [saving, setSaving] = useState<'no' | 'saving' | 'failed'>('no');
  const [asking, setAsking] = useState(false);
  const [showTips, setShowTips] = useState(true);
  const [message, setMessage] = useMessage();
  const online = useOnline();
  const keyboardOpen = useKeyboardOpen();
  const draftNow = useRef(draft);
  draftNow.current = draft;

  const today = dayOf(new Date());
  const workouts = useMemo(() => [...unsorted].sort(byNewest), [unsorted]);
  const catalog = useMemo(() => buildCatalog(customExercises, hiddenExercises), [customExercises, hiddenExercises]);
  const change = useCallback((fn: (d: Draft) => Draft) => setDraft(d => d && fn(d)), []);

  useEffect(() => {
    if (draft) setStored(keepDraft(uid, draft));
    else clearDraft(uid);
  }, [draft, uid]);

  const result = useMemo(() => draft && finishDraft(draft, catalog.loadOf, today), [draft, catalog, today]);
  const allIssues: Issue[] = result?.issues ?? [];
  const issues = showIssues ? allIssues : [];

  const open = (next: Draft) => {
    const old = draft;
    const oldKeys = openKeys;
    setDraft(next);
    setOpenKeys(next.exercises.slice(0, isWide() ? undefined : 1).map(e => e.key));
    setShowIssues(false);
    setSaving('no');
    setMessage(old && old.exercises.length > 0
      ? { text: `Your unsaved ${old.name.trim() || 'workout'} was replaced`, undo: () => { setDraft(old); setOpenKeys(oldKeys); } }
      : null);
    go('workout');
  };

  const finish = () => {
    const blocking = allIssues.filter(i => !FINISH_FIELDS.includes(i.field));
    setShowIssues(blocking.length > 0);
    if (blocking.length === 0) {
      setMessage(null);
      setSaving('no');
      go('finish');
      return;
    }
    const keys = blocking.flatMap(i => i.exerciseKey ?? []);
    setOpenKeys(old => [...new Set([...old, ...keys])]);
    const first = blocking[0];
    setMessage({ text: first.exerciseKey ? 'Some sets are not complete' : first.message });
    if (first.setId) {
      const id = fieldId(first.setId, first.field as Parameters<typeof fieldId>[1]);
      // The exercise may have been closed, so wait until its fields exist.
      setTimeout(() => document.getElementById(id)?.focus());
    }
  };

  const save = async () => {
    if (!draft || !result || saving === 'saving') return;
    if (!result.workout) {
      setShowIssues(true);
      if (allIssues.some(i => !FINISH_FIELDS.includes(i.field))) back('workout');
      return;
    }
    const { workout } = result;
    setSaving('saving');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!navigator.onLine) throw new Error('offline');
      await Promise.race([
        onSave(workout),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), SAVE_TIMEOUT_MS); }),
      ]);
    } catch (error) {
      console.error('Workout not saved', error);
      setSaving('failed');
      return;
    } finally {
      clearTimeout(timer);
    }
    setSaving('no');
    // Anything typed while it was being saved is not on the server yet, so keep it.
    if (draftNow.current !== draft) return;
    setSaved(workout);
    setDraft(null);
    setShowIssues(false);
    go('saved');
  };

  const isEdit = !!draft && workouts.some(w => w.id === draft.id);
  const discard = () => {
    setAsking(false);
    setDraft(null);
    setMessage(null);
    go('start');
  };

  // The Back button can lead to a view whose workout is already saved or discarded.
  const shown: View = view === 'saved' ? (saved ? 'saved' : 'start') : draft ? view : 'start';

  return (
    <div className="relative flex h-dvh flex-col bg-app font-app leading-[1.35] text-ink tabular-nums scheme-dark [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-main [&_button]:cursor-pointer [&_button:disabled]:cursor-default">
      {shown === 'start' && (
        <StartView workouts={workouts} plans={plans} draft={draft} today={today} catalog={catalog}
          onContinue={() => go('workout')} onRepeat={w => open(repeatWorkout(w, today))}
          onPlan={p => open(startFromPlan(p, today, workouts))} onEmpty={() => open(startEmpty('Workout', today))} onLogOut={onLogOut} />
      )}
      {shown === 'workout' && draft && (
        <WorkoutView draft={draft} workouts={workouts} catalog={catalog} today={today} showRpe={showRpe} online={online} stored={stored}
          keyboardOpen={keyboardOpen} issues={issues} openKeys={openKeys} showTips={showTips} isEdit={isEdit}
          onChange={change} onRemoved={(text, removed) => setMessage({ text, undo: () => change(d => undoRemove(d, removed)) })}
          onToggle={key => setOpenKeys(old => (old.includes(key) ? old.filter(k => k !== key) : [...old, key]))}
          onHideTips={() => setShowTips(false)} onBack={() => back('start')} onAdd={() => { setMessage(m => (m?.undo ? m : null)); go('pick'); }}
          onDiscard={() => setAsking(true)} onFinish={finish} />
      )}
      {shown === 'pick' && draft && (
        <PickerView catalog={catalog} workouts={workouts.filter(w => w.id !== draft.id)} date={draft.date}
          usedIds={draft.exercises.map(e => e.exerciseId)} onCancel={() => back('workout')}
          onPick={id => {
            const next = addExercise(draft, id, workouts.filter(w => w.id !== draft.id));
            const { key } = next.exercises[next.exercises.length - 1];
            setDraft(next);
            setOpenKeys(old => (isWide() ? [...old, key] : [key]));
            back('workout');
          }} />
      )}
      {shown === 'finish' && draft && (
        <FinishView draft={draft} workSets={result?.workout ? countWorkSets(result.workout) : 0} issues={issues}
          saving={saving === 'saving'} failed={saving === 'failed'} onChange={change} onBack={() => back('workout')} onSave={save} />
      )}
      {shown === 'saved' && saved && (
        <SavedView workout={saved} workouts={workouts} catalog={catalog} today={today}
          onEdit={() => open(editWorkout(saved))} onDone={() => go('start')} />
      )}

      {message && <Toast text={message.text} onUndo={message.undo && (() => { message.undo!(); setMessage(null); })} />}
      {asking && (
        <AskDialog title={isEdit ? 'Discard your changes?' : 'Discard this workout?'}
          text={isEdit ? 'The saved workout stays as it was.' : 'All sets you entered here are deleted. You can’t undo this.'}
          yes={isEdit ? 'Discard changes' : 'Discard workout'} onYes={discard} onNo={() => setAsking(false)} />
      )}
    </div>
  );
}
