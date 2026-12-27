import { FormEvent, useState } from 'react';
import { AppActions, AppData, NOT_SAVED } from '../app/types';
import { GoalFields, withMeasure } from '../goals/GoalFields';
import { dayOf, formatBodyWeight } from '../log/format';
import { Button, Choice, FIELD } from '../log/ui';
import { parseBodyWeight } from '../training/bodyWeight';
import { buildCatalog } from '../training/catalog';
import { BLANK_GOAL, goalFormIn } from '../training/goalForm';
import { GoalSource } from '../training/goals';
import { goalOf, SETUP_STEPS, SetupAnswers, setupError, startSetup } from '../training/setup';
import { clearSetup, confirmed, keepSetup, loadSetup } from '../training/storage';
import { Unit } from '../training/units';
import { Goal } from '../training/workout';
import { Page } from './AccountScreens';
import { UnitChoice } from './UnitChoice';

const catalog = buildCatalog();
const TITLES = { name: 'What should we call you?', unit: 'Kilograms or pounds?', weight: 'What do you weigh today?', goal: 'Do you have a first goal?' };
const GOAL_TYPES: [Goal['type'], string][] = [['reps', 'More reps'], ['weight', 'Lift more'], ['body-weight', 'Body weight'], ['weekly-km', 'Weekly running']];

/** One question per step. Everything is saved together at the end, and until then kept on this device. */
export function SetupScreen({ uid, profile, actions, onLogOut }: { uid: string; profile: AppData['profile']; actions: AppActions; onLogOut: () => void }) {
  const [answers, setAnswers] = useState(() => loadSetup(uid) ?? startSetup(profile.name, profile.unit));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const today = dayOf(new Date());
  const { step, name, unit, weight, goal } = answers;
  const current = SETUP_STEPS[step];
  const isLast = step === SETUP_STEPS.length - 1;

  const put = (change: Partial<SetupAnswers>) => {
    const next = { ...answers, ...change };
    keepSetup(uid, next);
    setAnswers(next);
    setError('');
  };
  const sourceFor = (typed: string): GoalSource => {
    const kg = parseBodyWeight(typed, unit);
    return { workouts: [], weights: kg === null ? [] : [{ day: today, kg }], catalog };
  };
  const changeUnit = (next: Unit) => {
    const kg = parseBodyWeight(weight, unit);
    put({ unit: next, goal: goalFormIn(goal, next), ...(kg !== null && { weight: formatBodyWeight(kg, next) }) });
  };
  /** The start of a body weight goal is the weight of the step before. */
  const changeWeight = (typed: string) =>
    put({ weight: typed, ...(goal.type === 'body-weight' && { goal: withMeasure(goal, {}, [], sourceFor(typed)) }) });

  const finish = async (last: SetupAnswers) => {
    const kg = parseBodyWeight(last.weight, last.unit);
    const first = goalOf(last, today);
    setSaving(true);
    try {
      if (kg !== null) await confirmed(() => actions.saveWeight({ day: today, kg }));
      // A fixed id, so trying again after a lost connection makes no second goal.
      if (first) await confirmed(() => actions.saveGoal({ ...first, id: 'first' }));
      // Last, because this closes the setup.
      await confirmed(() => actions.updateProfile({ name: last.name.trim(), unit: last.unit, setupDone: true }));
      clearSetup(uid);
    } catch {
      setError(NOT_SAVED);
      setSaving(false);
    }
  };
  const next = (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const problem = setupError(answers, today);
    if (problem) setError(problem);
    else if (isLast) finish(answers);
    else put({ step: step + 1 });
  };
  const skip = () => {
    if (isLast) {
      const last = { ...answers, goal: { ...BLANK_GOAL, unit } };
      put(last);
      finish(last);
    } else {
      put({ step: step + 1, weight: '' });
    }
  };

  return (
    <form noValidate onSubmit={next}>
      <Page footer={<>
        {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
        <Button look="main" type="submit" disabled={saving}>{saving ? 'Saving…' : isLast ? 'Start' : 'Continue'}</Button>
        {step === 0 && <Button look="link" onClick={onLogOut}>Use another account</Button>}
        {step > 0 && (
          <div className="grid auto-cols-fr grid-flow-col gap-2.5">
            <Button look="outline" disabled={saving} onClick={() => put({ step: step - 1 })}>Back</Button>
            {current !== 'unit' && <Button look="outline" disabled={saving} onClick={skip}>Skip</Button>}
          </div>
        )}
      </>}>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-dim">Step {step + 1} of {SETUP_STEPS.length}</p>
          <div aria-hidden="true" className="flex gap-1.5">{SETUP_STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-main' : 'bg-field'}`} />)}</div>
        </div>
        <h1 className="text-[1.875rem] leading-tight font-extrabold">{TITLES[current]}</h1>
        {current === 'name' && (
          <label className="flex flex-col gap-2 font-semibold">Name
            <input value={name} maxLength={100} autoComplete="given-name" aria-invalid={!!error} onChange={e => put({ name: e.target.value })} className={`${FIELD} h-13! text-lg ${error ? 'border-danger!' : ''}`} />
          </label>
        )}
        {current === 'unit' && (
          <>
            <UnitChoice unit={unit} onChange={changeUnit} />
            <p className="text-dim">You can change this later. Your old numbers are converted.</p>
          </>
        )}
        {current === 'weight' && (
          <>
            <label className="flex flex-col gap-2 font-semibold">Body weight in {unit}
              <input value={weight} inputMode="decimal" autoComplete="off" placeholder="Leave empty if you like" aria-invalid={!!error} onChange={e => changeWeight(e.target.value)} className={`${FIELD} h-13! text-lg ${error ? 'border-danger!' : ''}`} />
            </label>
            <p className="text-dim">It is used only for your weight chart. Only you see it in the app.</p>
          </>
        )}
        {current === 'goal' && (
          <>
            <div role="group" aria-label="Type of goal" className="grid flex-none grid-cols-2 gap-2">
              {GOAL_TYPES.map(([type, label]) => (
                <Choice key={type} on={goal.type === type} className="h-13! rounded-xl" onClick={() => put({ goal: goal.type === type ? { ...BLANK_GOAL, unit } : withMeasure(goal, { type }, [], sourceFor(weight)) })}>{label}</Choice>
              ))}
            </div>
            {goal.type === '' ? <p className="text-dim">Choose one, or skip this. You can add goals later.</p>
              : <GoalFields form={goal} goals={[]} source={sourceFor(weight)} today={today} onChange={form => put({ goal: form })} />}
          </>
        )}
      </Page>
    </form>
  );
}
