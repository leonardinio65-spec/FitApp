import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Route } from '../app/route';
import { AppActions, NOT_SAVED } from '../app/types';
import { useUnit } from '../app/unit';
import { describeSets } from '../log/format';
import { useMessage } from '../log/hooks';
import { GROUPS } from '../log/PickerView';
import { AskDialog, BottomBar, Button, CARD, Choice, FIELD, PAGE, TITLE, Toast, WIDE } from '../log/ui';
import { Catalog, CatalogExercise, recentExercises, searchExercises } from '../training/catalog';
import { lastSetsOf } from '../training/draft';
import { confirmed } from '../training/storage';
import { CustomExercise, Workout } from '../training/workout';
import { BLANK_FORM, ExerciseForm, ExerciseFormValues } from './ExerciseForm';
import { ExercisePage } from './ExercisePage';

const LIST: Route = { tab: 'Exercises', view: 'list' };
const FORM: Route = { tab: 'Exercises', view: 'form' };
const pageOf = (id: string): Route => ({ tab: 'Exercises', view: 'one', id });

export const OwnMark = () => <span className="rounded-lg border-[1.5px] border-line px-2 text-[0.8125rem] font-semibold text-dim">My own</span>;

export function ExercisesScreen({ active, route, go, back, workouts, exercises, hidden, catalog, today, actions, onSetGoal }: {
  active: boolean;
  route: Route;
  go: (route: Route) => void;
  back: (to: Route) => void;
  workouts: Workout[];
  /** The user's own exercises. */
  exercises: CustomExercise[];
  hidden: string[];
  catalog: Catalog;
  today: string;
  actions: AppActions;
  onSetGoal: (exerciseId: string) => void;
}) {
  const [form, setForm] = useState<{ values: ExerciseFormValues; before: ExerciseFormValues } | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useMessage();

  const own = (id?: string) => exercises.find(e => e.id === id);
  const editing = form ?? { values: BLANK_FORM, before: BLANK_FORM };
  const changed = JSON.stringify(editing.values) !== JSON.stringify(editing.before);
  const shown = route.tab === 'Exercises' ? route.view : 'list';
  const exercise = shown === 'one' && route.id ? catalog.get(route.id) : undefined;

  const openForm = (e?: CustomExercise) => {
    const values = e ? { id: e.id, name: e.name, group: e.group, load: e.load, main: e.main, helpers: e.helpers } : BLANK_FORM;
    setForm({ values, before: values });
    go(FORM);
  };

  const setHidden = async (id: string, away: boolean) => {
    const mine = own(id);
    try {
      await confirmed(() => (mine
        ? actions.saveExercise({ ...mine, archived: away })
        : actions.updateProfile({ hiddenExercises: away ? [...new Set([...hidden, id])] : hidden.filter(h => h !== id) })));
      setMessage({ text: `${catalog.nameOf(id)} is ${away ? 'hidden' : 'back in the list'}` });
    } catch {
      setMessage({ text: NOT_SAVED });
    }
  };

  const save = async (values: ExerciseFormValues) => {
    if (saving || !values.load) return;
    const saved: CustomExercise = {
      ...own(values.id), id: values.id ?? uuidv4(), name: values.name.trim(), group: values.group, load: values.load, main: values.main, helpers: values.helpers,
    };
    setSaving(true);
    try {
      await confirmed(() => actions.saveExercise(saved));
      setForm(null);
      setMessage({ text: 'Exercise saved' });
      if (values.id) back(pageOf(saved.id));
      else go(pageOf(saved.id));
    } catch {
      setMessage({ text: NOT_SAVED });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {shown === 'form' ? (
        <ExerciseForm key={editing.values.id ?? 'new'} values={editing.values} saving={saving} catalog={catalog}
          locked={!!editing.values.id && workouts.some(w => w.sets.some(s => s.exerciseId === editing.values.id))}
          onChange={values => setForm({ values, before: editing.before })} onSave={() => save(editing.values)}
          onOpenExisting={id => { setForm(null); go(pageOf(id)); }}
          onBack={() => { if (!changed) setForm(null); back(editing.values.id ? pageOf(editing.values.id) : LIST); }} />
      ) : exercise ? (
        <ExercisePage key={exercise.id} exercise={exercise} isOwn={!!own(exercise.id)} isHidden={catalog.isHidden(exercise.id)} workouts={workouts} today={today}
          onBack={() => back(LIST)} onEdit={() => openForm(own(exercise.id))} onSetGoal={() => onSetGoal(exercise.id)} onHide={away => setHidden(exercise.id, away)}
          onOpenWorkout={id => go({ tab: 'History', view: 'one', id })} />
      ) : (
        <ExerciseList workouts={workouts} catalog={catalog} today={today} isOwn={id => !!own(id)} onOpen={id => go(pageOf(id))} onNew={() => (changed ? go(FORM) : openForm())} />
      )}
      {message && <Toast text={message.text} />}
      {/* Also asked after the phone's Back button, which leaves the form without a question. */}
      {active && shown !== 'form' && changed && (
        <AskDialog title="Keep your changes?" text="You changed this exercise and didn’t save it." yes="Discard changes" no="Keep editing"
          onYes={() => setForm(null)} onNo={() => go(FORM)} />
      )}
    </>
  );
}

const FIRST_SHOWN = 16;
type Filter = CatalogExercise['group'] | 'All' | 'Hidden';

function ExerciseList({ workouts, catalog, today, isOwn, onOpen, onNew }: {
  workouts: Workout[]; catalog: Catalog; today: string; isOwn: (id: string) => boolean; onOpen: (id: string) => void; onNew: () => void;
}) {
  const unit = useUnit();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [showAll, setShowAll] = useState(false);

  const pool = filter === 'Hidden' ? catalog.all.filter(e => catalog.isHidden(e.id)) : catalog.visible;
  const recent = recentExercises(workouts, Infinity);
  // Exercises the user does come first, the latest at the top.
  const order = (e: CatalogExercise) => { const i = recent.indexOf(e.id); return i < 0 ? recent.length : i; };
  const found = searchExercises(pool, query, filter === 'Hidden' ? 'All' : filter).sort((a, b) => order(a) - order(b));
  const nothingHidden = filter === 'Hidden' && !query.trim();

  return (
    <>
      <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6`}>
        <h1 className={TITLE}>Exercises</h1>
        <input type="search" aria-label="Search exercises" placeholder="Search, for example row" value={query} onChange={e => setQuery(e.target.value)} className={`${FIELD} flex-none bg-card!`} />
        <div role="group" aria-label="Filter" className="flex flex-wrap gap-2">
          {(['All', ...GROUPS, 'Hidden'] as const).map(g => (
            <Choice key={g} on={g === filter} className="rounded-full px-3.5 text-[0.9375rem]" onClick={() => { setFilter(g); setShowAll(false); }}>{g}</Choice>
          ))}
        </div>
        {filter === 'Hidden' && <p className="text-[0.9375rem] text-dim">Hidden exercises don’t appear when you log. Their history stays.</p>}
        <ul className="grid gap-x-8 lg:grid-cols-2">
          {found.slice(0, showAll ? undefined : FIRST_SHOWN).map(e => {
            const last = lastSetsOf(workouts, e.id, today).filter(s => s.setType !== 'Warm-up');
            return (
              <li key={e.id}>
                <button type="button" onClick={() => onOpen(e.id)} className="flex min-h-16 w-full items-center justify-between gap-3 border-b border-line py-2 text-left">
                  <span className="flex min-w-0 flex-col">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold wrap-anywhere">{e.name}{isOwn(e.id) && <OwnMark />}</span>
                    <span className="text-sm text-dim">{e.main.join(', ') || 'Distance and time'}</span>
                  </span>
                  {last.length > 0 && <span className="max-w-[46%] flex-none text-right text-sm text-dim">{describeSets(e.load, last, unit)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {found.length > FIRST_SHOWN && !showAll && <Button look="outline" className="flex-none" onClick={() => setShowAll(true)}>Show all {found.length}</Button>}
        {found.length === 0 && (
          <section role="status" className={CARD}>
            <h2 className="text-lg font-bold">{nothingHidden ? 'Nothing is hidden' : 'No exercise with that name'}</h2>
            <p className="text-dim">{nothingHidden ? 'You can hide exercises you never do.' : 'Check the spelling, or create it yourself below.'}</p>
          </section>
        )}
      </main>
      <BottomBar><Button look="main" onClick={onNew}>+ New exercise</Button></BottomBar>
    </>
  );
}
