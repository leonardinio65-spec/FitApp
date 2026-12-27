import { FormEvent, useState } from 'react';
import { BackTo, BottomBar, Button, Choice, PAGE, TITLE } from '../log/ui';
import { finishGoal, GoalForm } from '../training/goalForm';
import { GoalSource } from '../training/goals';
import { Goal } from '../training/workout';
import { GoalFields, withMeasure } from './GoalFields';

const TYPES: [Goal['type'], string][] = [
  ['reps', 'More reps in one set'],
  ['weight', 'More weight for a number of reps'],
  ['body-weight', 'A body weight'],
  ['weekly-km', 'Kilometres every week'],
  ['run-time', 'A time for a distance'],
];

export function GoalFormPage({ form, goals, source, today, saving, onChange, onSave, onBack }: {
  form: GoalForm;
  goals: Goal[];
  source: GoalSource;
  today: string;
  saving: boolean;
  onChange: (form: GoalForm) => void;
  onSave: (goal: Goal) => void;
  onBack: () => void;
}) {
  const [tried, setTried] = useState(false);
  const { goal, error } = finishGoal(form, goals, today);
  const change = (next: GoalForm) => { setTried(false); onChange(next); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (goal) onSave(goal);
    else setTried(true);
  };

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <main className={`${PAGE} mx-auto w-full max-w-[38.75rem] gap-[1.125rem] pt-5 pb-6`}>
        <BackTo label={form.id ? 'Goal' : 'Goals'} onClick={onBack} />
        <h1 className={TITLE}>{form.id ? 'Edit goal' : 'New goal'}</h1>
        <div role="group" aria-label="What do you want to reach?" className="flex flex-col gap-2">
          <span className="font-semibold">What do you want to reach?</span>
          {TYPES.map(([type, name]) => (
            <Choice key={type} on={form.type === type} className="h-12! rounded-xl px-3.5 text-left" onClick={() => form.type !== type && change(withMeasure(form, { type }, goals, source))}>{name}</Choice>
          ))}
        </div>
        <GoalFields form={form} goals={goals} source={source} today={today} onChange={change} />
      </main>
      <BottomBar>
        {tried && error && <p role="alert" className="pb-2.5 font-semibold text-danger">{error}</p>}
        <Button look="main" type="submit" disabled={saving} className={goal ? '' : 'opacity-60'}>{saving ? 'Saving…' : 'Save goal'}</Button>
      </BottomBar>
    </form>
  );
}
