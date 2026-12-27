import { ReactNode, useState } from 'react';
import { GROUPS } from '../log/PickerView';
import { BackTo, BottomBar, Button, Choice, FIELD, Icon, PAGE, TITLE } from '../log/ui';
import { Catalog, findByName } from '../training/catalog';
import { LoadType, Muscle, MUSCLES } from '../training/exerciseLibrary';
import { MuscleGroup } from '../types';

/** What the user types in, in words. */
export const LOAD_TEXT: Record<LoadType, string> = {
  total: 'Whole weight, bar included',
  'per-hand': 'Weight of one dumbbell',
  machine: 'Weight on the machine',
  added: 'Body weight, plus extra weight if you use any',
  assisted: 'Body weight, and the weight that helps you',
  time: 'Seconds, plus extra weight if you use any',
  run: 'Kilometres and minutes',
};

export interface ExerciseFormValues { id?: string; name: string; group: MuscleGroup; load: LoadType | ''; main: Muscle[]; helpers: Muscle[] }
export const BLANK_FORM: ExerciseFormValues = { name: '', group: 'Chest', load: '', main: [], helpers: [] };

/** Main and helper muscles. A muscle is never both. The import uses the same fields. */
export function MuscleFields({ main, helpers, error, onChange }: {
  main: Muscle[]; helpers: Muscle[]; error?: ReactNode; onChange: (change: { main: Muscle[]; helpers: Muscle[] }) => void;
}) {
  const values = { main, helpers };
  const toggle = (list: 'main' | 'helpers', muscle: Muscle) => {
    const without = { main: main.filter(m => m !== muscle), helpers: helpers.filter(m => m !== muscle) };
    onChange(values[list].includes(muscle) ? without : { ...without, [list]: [...without[list], muscle] });
  };
  const muscles = (list: 'main' | 'helpers', title: string, hint: string) => (
    <div role="group" aria-label={title} className="flex flex-col gap-2">
      <span className="font-semibold">{title}</span>
      <span className="text-sm text-dim">{hint}</span>
      <div className="flex flex-wrap gap-2">
        {MUSCLES.map(m => <Choice key={m} on={values[list].includes(m)} className="rounded-full px-3.5 text-[0.9375rem]" onClick={() => toggle(list, m)}>{m}</Choice>)}
      </div>
    </div>
  );
  return (
    <>
      {muscles('main', 'Main muscles', 'They count as one full set. Choose at least one.')}
      {error}
      {muscles('helpers', 'Helper muscles (optional)', 'They count as half a set.')}
    </>
  );
}

export function ExerciseForm({ values, locked, saving, catalog, onChange, onSave, onBack, onOpenExisting }: {
  values: ExerciseFormValues;
  /** The type can't change once there are saved sets. */
  locked: boolean;
  saving: boolean;
  catalog: Catalog;
  onChange: (values: ExerciseFormValues) => void;
  onSave: () => void;
  onBack: () => void;
  onOpenExisting: (id: string) => void;
}) {
  const [tried, setTried] = useState(false);
  const twin = findByName(catalog, values.name, values.id);
  const nameError = twin ? `${twin.name} is already in the list` : tried && !values.name.trim() ? 'Enter a name' : '';
  const complete = values.name.trim() !== '' && !twin && values.load !== '' && values.main.length > 0;

  const error = (text: string) => <span role="alert" className="text-[0.9375rem] font-semibold text-danger">{text}</span>;

  return (
    <>
      <main className={`${PAGE} mx-auto w-full max-w-[38.75rem] gap-[1.125rem] pt-5 pb-6`}>
        <BackTo label={values.id ? catalog.nameOf(values.id) : 'Exercises'} onClick={onBack} />
        <h1 className={TITLE}>{values.id ? 'Edit exercise' : 'New exercise'}</h1>
        <p className="text-dim">Every chart depends on the type and muscles, so please choose them carefully.</p>
        <label className="flex flex-col gap-2 font-semibold">Name
          <input value={values.name} maxLength={100} autoComplete="off" aria-invalid={!!nameError} onChange={e => onChange({ ...values, name: e.target.value })}
            className={`${FIELD} text-lg ${nameError ? 'border-danger!' : ''}`} />
          {nameError && error(nameError)}
        </label>
        {twin && <Button look="link" className="self-start" onClick={() => onOpenExisting(twin.id)}>Open {twin.name}</Button>}
        <label className="flex flex-col gap-2 font-semibold">Group
          <select value={values.group} onChange={e => onChange({ ...values, group: e.target.value as MuscleGroup })} className={FIELD}>
            {GROUPS.filter(g => g !== 'Cardio').map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
        {locked && values.load ? (
          <div className="flex flex-col gap-2">
            <span className="font-semibold">What do you enter?</span>
            <span className="flex min-h-12 items-center gap-2.5 rounded-[0.625rem] border-[1.5px] border-line px-3 text-dim"><Icon name="lock" />{LOAD_TEXT[values.load]}</span>
            <span className="text-sm text-dim">The type is locked, because this exercise has saved sets. Changing it would change your old numbers.</span>
          </div>
        ) : (
          <label className="flex flex-col gap-2 font-semibold">What do you enter?
            <select value={values.load} aria-invalid={tried && !values.load} onChange={e => onChange({ ...values, load: e.target.value as LoadType | '' })} className={`${FIELD} ${tried && !values.load ? 'border-danger!' : ''}`}>
              <option value="">Choose</option>
              {(Object.keys(LOAD_TEXT) as LoadType[]).filter(l => l !== 'run').map(l => <option key={l} value={l}>{LOAD_TEXT[l]}</option>)}
            </select>
            {tried && !values.load && error('Choose what you enter')}
          </label>
        )}
        <MuscleFields main={values.main} helpers={values.helpers} onChange={change => onChange({ ...values, ...change })}
          error={tried && values.main.length === 0 && error('Choose at least one main muscle')} />
      </main>
      <BottomBar>
        <Button look="main" className={complete ? '' : 'opacity-60'} disabled={saving} onClick={() => (complete ? onSave() : setTried(true))}>{saving ? 'Saving…' : 'Save exercise'}</Button>
      </BottomBar>
    </>
  );
}
