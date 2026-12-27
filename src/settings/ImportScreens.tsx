import { ReactNode, useMemo, useRef, useState } from 'react';
import { Route } from '../app/route';
import { AppActions, AppData } from '../app/types';
import { LOAD_TEXT, MuscleFields } from '../exercises/ExerciseForm';
import { formatDay, plural } from '../log/format';
import { BackTo, BottomBar, Button, CARD, COLUMN, FIELD, TITLE } from '../log/ui';
import { EXERCISE_LIBRARY, getLibraryExercise, LoadType } from '../training/exerciseLibrary';
import { applyAnswers, ImportData, ImportPreview, onlyNew, readBackup } from '../training/importBackup';
import { answersOf, BLANK_IMPORT, BLANK_OWN, fitsRun, ImportForm, missingFor, OwnForm, Question, questionsOf, reportOf } from '../training/importQuestions';

const SETTINGS: Route = { tab: 'Home', view: 'settings' };
const FILE: Route = { tab: 'Home', view: 'import' };
const REPORT: Route = { tab: 'Home', view: 'import-report' };
const ask = (index: number): Route => ({ tab: 'Home', view: `import-ask-${index}` });

const BY_NAME = [...EXERCISE_LIBRARY].sort((a, b) => a.name.localeCompare(b.name));
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const setsOf = ({ workouts }: Pick<ImportData, 'workouts'>) => workouts.reduce((sum, w) => sum + w.sets.length, 0);

/** The chosen file. `rest` is what wasn't in the app when it was chosen, so an import can't change its own questions. */
interface Chosen { name: string; full: ImportPreview; rest: ImportPreview }
interface Run { data: ImportData; done: number; state: 'running' | 'stopped' | 'done'; missing: number }

/** Import from the old app: file, report, questions, progress and result. Nothing is saved before the last question. */
export function ImportScreens({ view, go, back, data, today, actions }: {
  view: string; go: (route: Route) => void; back: (to: Route) => void; data: AppData; today: string; actions: AppActions;
}) {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [badFile, setBadFile] = useState(false);
  const [form, setForm] = useState<ImportForm>(BLANK_IMPORT);
  const [run, setRun] = useState<Run | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const report = useMemo(() => chosen && reportOf(chosen.full, chosen.rest), [chosen]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    let full: ImportPreview | null = null;
    try {
      full = readBackup(await file.text());
    } catch (error) {
      // A damaged file can look like a backup and still not be readable.
      console.error('Backup not read', error);
    }
    setBadFile(!full);
    if (!full) return;
    const rest = onlyNew(full, {
      workoutIds: new Set(data.workouts.map(w => w.id)), planIds: new Set(data.plans.map(p => p.id)), exercises: data.exercises,
    });
    setChosen({ name: file.name, full, rest });
    setForm(BLANK_IMPORT);
    go(REPORT);
  };

  const start = async (imported: ImportData) => {
    setRun(old => ({ data: imported, done: old?.done ?? 0, state: 'running', missing: 0 }));
    try {
      const { missing } = await actions.importData(imported, done => setRun(r => r && { ...r, done }));
      setRun(r => r && { ...r, state: 'done', missing });
    } catch (error) {
      console.error('Import stopped', error);
      setRun(r => r && { ...r, state: 'stopped' });
    }
  };
  const leave = (to: Route) => {
    setRun(null);
    setChosen(null);
    setBadFile(false);
    if (to === SETTINGS) back(to);
    else go(to);
  };

  if (!view.startsWith('import')) return null;
  if (run) return <RunView run={run} isPart={!!chosen && chosen.rest.workouts.length < chosen.full.workouts.length} already={chosen ? chosen.full.workouts.length - chosen.rest.workouts.length : 0} onContinue={() => start(run.data)} onLeave={leave} />;

  if (!chosen || !report || view === 'import') {
    return (
      <>
        <main className={COLUMN}>
          <BackTo label="Cancel import" onClick={() => leave(SETTINGS)} />
          <h1 className={TITLE}>Import a backup</h1>
          <p className="text-dim">Choose the file you downloaded from the old app. You see a report first, and nothing is saved until you agree.</p>
          {badFile && <p role="alert" className="font-semibold text-danger">This isn’t a backup from the old app. Choose the file that starts with “protracker-backup”.</p>}
        </main>
        <BottomBar>
          <input ref={input} type="file" accept=".json,application/json" aria-label="Backup file" className="hidden"
            // Emptied, so the same file can be chosen again.
            onChange={e => { const [file] = e.target.files ?? []; e.target.value = ''; choose(file); }} />
          <Button look="main" onClick={() => input.current?.click()}>Choose file</Button>
        </BottomBar>
      </>
    );
  }

  const { full, rest } = chosen;
  const questions = questionsOf(rest, form);
  const importText = `Import ${rest.workouts.length > 0 ? plural(rest.workouts.length, 'workout') : plural(rest.plans.length, 'plan')}`;
  const finish = () => start(applyAnswers(rest, answersOf(rest, form)));

  if (view === 'import-report') {
    const nothing = rest.workouts.length === 0 && rest.plans.length === 0;
    return (
      <>
        <main className={COLUMN}>
          <BackTo label="Cancel import" onClick={() => leave(SETTINGS)} />
          <h1 className={TITLE}>Check the report</h1>
          <p className="text-dim wrap-anywhere">{chosen.name}</p>
          <Facts facts={[[full.workouts.length, 'workout'], [full.report.setsBefore, 'set'], [full.plans.length, 'plan']]} />
          <section className={CARD}><h2 className="text-lg font-bold">{report.title}</h2>{report.lines.map(l => <p key={l}>{l}</p>)}</section>
          {questions.length > 0 && (
            <section className={CARD}>
              <h2 className="text-lg font-bold">{plural(questions.length, 'question')} for you</h2>
              <p>{aboutOf(questions)}</p>
            </section>
          )}
          <p className="text-dim">Your file and the old app stay as they are.</p>
        </main>
        <BottomBar>
          {nothing ? <Button look="main" onClick={() => leave(SETTINGS)}>Back to settings</Button>
            : questions.length > 0 ? <Button look="main" onClick={() => go(ask(0))}>Answer {plural(questions.length, 'question')}</Button>
            : <Button look="main" onClick={finish}>{importText}</Button>}
        </BottomBar>
      </>
    );
  }

  const index = Math.min(Number(view.replace('import-ask-', '')) || 0, questions.length - 1);
  const question = questions[index];
  const missing = missingFor(question, form);
  const isLast = index === questions.length - 1;
  return (
    <>
      <main key={index} className={COLUMN}>
        <BackTo label="Back" onClick={() => back(index > 0 ? ask(index - 1) : REPORT)} />
        <p className="text-sm font-semibold text-dim">Question {index + 1} of {questions.length}</p>
        <QuestionFields question={question} rest={rest} form={form} today={today} onChange={setForm} />
        {missing && <p role="status" className="font-semibold">{missing}</p>}
      </main>
      <BottomBar>
        <Button look="main" className="disabled:bg-card! disabled:text-dim!" disabled={missing !== null}
          // An earlier answer can have been changed with the phone's Back button.
          onClick={() => { const open = questions.findIndex(q => missingFor(q, form) !== null); if (!isLast) go(ask(index + 1)); else if (open >= 0) go(ask(open)); else finish(); }}>
          {isLast ? importText : 'Next question'}
        </Button>
      </BottomBar>
    </>
  );
}

function aboutOf(questions: Question[]) {
  const own = questions.filter(q => q.kind === 'exercise').length;
  const parts = [
    questions.some(q => q.kind === 'doubles') && 'possible double sets',
    own > 0 && (own === 1 ? 'one exercise that isn’t in the list' : `${own} exercises that aren’t in the list`),
    questions.some(q => q.kind === 'dumbbells') && 'dumbbell weights',
  ].filter(p => typeof p === 'string');
  const text = list(parts);
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

const Facts = ({ facts }: { facts: [number, string][] }) => (
  <dl className="grid grid-cols-3 gap-3">
    {facts.map(([value, label]) => (
      <div key={label} className="flex flex-col-reverse justify-end">
        <dt className="text-sm text-dim">{label}{value === 1 || /[^a-z]/.test(label) || label === 'new' ? '' : 's'}</dt><dd className="text-[1.75rem] leading-tight font-extrabold">{value.toLocaleString('en-US')}</dd>
      </div>
    ))}
  </dl>
);

const Option = ({ on, title, text, onClick }: { on: boolean; title: string; text: string; onClick: () => void }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-16 flex-col justify-center rounded-2xl border-2 bg-card px-4 py-2.5 text-left ${on ? 'border-main' : 'border-line'}`}>
    <span className="font-bold">{title}</span><span className="text-[0.9375rem] text-dim">{text}</span>
  </button>
);

function QuestionFields({ question, rest, form, today, onChange }: { question: Question; rest: ImportPreview; form: ImportForm; today: string; onChange: (form: ImportForm) => void }) {
  const page = (title: string, text: string, options: ReactNode) => (
    <>
      <h1 className="text-[1.875rem] leading-tight font-extrabold wrap-anywhere">{title}</h1>
      <p className="text-dim">{text}</p>
      <div className="flex flex-col gap-2.5">{options}</div>
    </>
  );

  if (question.kind === 'doubles') {
    const doubles = rest.report.possibleDoubles;
    const [first] = doubles;
    const copies = doubles.reduce((sum, d) => sum + d.sets / 2, 0);
    const others = doubles.length - 1;
    return page('Are these double sets?',
      `${formatDay(first.date, today)}, ${first.exercise}: the same ${first.sets / 2} sets are saved twice.${others > 0 ? ` This also happened ${others === 1 ? 'one more time' : `${others} more times`}.` : ''}`,
      <>
        <Option on={form.doubles === 'remove'} title="Remove the copies" text={`${copies} sets are left out`} onClick={() => onChange({ ...form, doubles: 'remove' })} />
        <Option on={form.doubles === 'keep'} title="Keep them all" text="I really did these sets" onClick={() => onChange({ ...form, doubles: 'keep' })} />
      </>);
  }
  if (question.kind === 'dumbbells') {
    return page('How did you enter dumbbell weights?', `The new app always uses the weight of one dumbbell. This is about ${list(question.names)}.`,
      <>
        <Option on={form.dumbbells === 'one'} title="One dumbbell" text="The numbers stay the same" onClick={() => onChange({ ...form, dumbbells: 'one' })} />
        <Option on={form.dumbbells === 'both'} title="Both together" text="The numbers are divided by two" onClick={() => onChange({ ...form, dumbbells: 'both' })} />
      </>);
  }

  const { exercise } = question;
  const own = form.exercises[exercise.id];
  const put = (change: Partial<OwnForm>) =>
    onChange({ ...form, exercises: { ...form.exercises, [exercise.id]: { choice: 'same', ...BLANK_OWN, ...own, ...change } } });
  const sets = rest.workouts.flatMap(w => w.sets).filter(s => s.exerciseId === exercise.id).length;
  const same = own && getLibraryExercise(own.sameAs);
  return (
    <>
      {page(`What is “${exercise.name}”?`, `This exercise isn’t in the new list. ${sets > 0 ? `It has ${plural(sets, 'set')}.` : 'It is only in a plan.'}`,
        <>
          <Option on={own?.choice === 'same'} title="It’s in the list under another name" text="Its history joins that exercise" onClick={() => put({ choice: 'same' })} />
          <Option on={own?.choice === 'own'} title="Keep it as my own exercise" text="You choose its type and muscles now" onClick={() => put({ choice: 'own' })} />
        </>)}
      {own?.choice === 'same' && (
        <label className="flex flex-col gap-2 font-semibold">Which exercise?
          <select value={own.sameAs} onChange={e => put({ sameAs: e.target.value })} className={`${FIELD} h-13! text-lg`}>
            <option value="">Choose</option>
            {BY_NAME.filter(e => fitsRun(exercise, e.load)).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {same && <span className="text-sm font-normal text-dim">You enter: {LOAD_TEXT[same.load]}</span>}
        </label>
      )}
      {own?.choice === 'own' && (
        <>
          <label className="flex flex-col gap-2 font-semibold">What do you enter for it?
            <select value={own.load} onChange={e => put({ load: e.target.value as LoadType | '' })} className={`${FIELD} h-13!`}>
              <option value="">Choose</option>
              {(Object.keys(LOAD_TEXT) as LoadType[]).filter(l => fitsRun(exercise, l)).map(l => <option key={l} value={l}>{LOAD_TEXT[l]}</option>)}
            </select>
          </label>
          {own.load && own.load !== 'run' && <MuscleFields main={own.main} helpers={own.helpers} onChange={put} />}
        </>
      )}
    </>
  );
}

function RunView({ run: { data, done, state, missing }, isPart, already, onContinue, onLeave }: {
  run: Run;
  /** Some workouts of the file were here before. */
  isPart: boolean;
  already: number;
  onContinue: () => void;
  onLeave: (to: Route) => void;
}) {
  const total = data.workouts.length;
  const leave = <Button look="outline" onClick={() => onLeave(SETTINGS)}>Back to settings</Button>;
  if (state === 'done') {
    return (
      <>
        <main className={COLUMN}>
          <div role="status"><h1 className={TITLE}>{missing > 0 ? 'Some workouts are missing' : isPart ? `${plural(total, 'workout')} added` : 'Your data is here'}</h1></div>
          {isPart ? <Facts facts={[[total, 'new'], [already, 'already here']]} /> : <Facts facts={[[total, 'workout'], [setsOf(data), 'set'], [data.plans.length, 'plan']]} />}
          {missing > 0 ? <p role="alert" className="font-semibold text-danger">{plural(missing, 'workout')} did not arrive. Continue the import to try again. Nothing is saved twice.</p>
            : <p className="text-dim">{isPart ? 'The workouts that were already here did not change.' : 'Compare the number of workouts with the old app. Your old app stays as it is.'}</p>}
        </main>
        <BottomBar>
          <div className="flex flex-col gap-2.5">
            {missing > 0 ? <Button look="main" onClick={onContinue}>Continue the import</Button> : <Button look="main" onClick={() => onLeave({ tab: 'History', view: 'list' })}>Look at History</Button>}
            {leave}
          </div>
        </BottomBar>
      </>
    );
  }
  const stopped = state === 'stopped';
  return (
    <>
      <main className={`${COLUMN} justify-center`}>
        <h1 className={TITLE}>{stopped ? 'The import stopped' : 'Bringing in your workouts'}</h1>
        <div role="progressbar" aria-label="Import progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="h-3.5 flex-none overflow-hidden rounded-full bg-card">
          <div className="h-full rounded-full bg-main" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
        <p className="font-semibold">{done} of {plural(total, 'workout')}</p>
        {stopped ? <p role="alert" className="font-semibold text-danger">Check your internet and try again. The workouts that are here stay here.</p>
          : <p className="text-dim">Keep the app open. If it stops, start again with the same file. Nothing is saved twice.</p>}
      </main>
      {stopped && <BottomBar><div className="flex flex-col gap-2.5"><Button look="main" onClick={onContinue}>Continue the import</Button>{leave}</div></BottomBar>}
    </>
  );
}
