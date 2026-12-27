import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { UnitChoice } from '../account/UnitChoice';
import { Route } from '../app/route';
import { AccountActions, AppActions, AppData, NOT_SAVED } from '../app/types';
import { formatNumber, plural } from '../log/format';
import { useMessage } from '../log/hooks';
import { AskDialog, BackTo, BottomBar, Button, CARD, COLUMN, FIELD, Icon, TITLE, Toast } from '../log/ui';
import { TargetStepper, useMuscleTargets } from '../progress/useMuscleTargets';
import { LIMITS } from '../training/draft';
import { MUSCLES } from '../training/exerciseLibrary';
import { activeGoals } from '../training/goals';
import { downloadOwnBackup } from '../training/ownBackup';
import { nameError } from '../training/setup';
import { parseNumber, Unit } from '../training/units';
import { confirmed } from '../training/storage';
import { ImportScreens } from './ImportScreens';

const HOME: Route = { tab: 'Home', view: 'home' };
const SETTINGS: Route = { tab: 'Home', view: 'settings' };

export function SettingsScreens({ view, go, back, data, today, actions, account, unfinished }: {
  /** The open screen of the Home tab. Empty when another tab is open. */
  view: string;
  go: (route: Route) => void;
  back: (to: Route) => void;
  data: AppData;
  today: string;
  actions: AppActions;
  account: AccountActions;
  /** Name of the unfinished workout, or empty. */
  unfinished: string;
}) {
  const { profile, goals } = data;
  const [message, setMessage] = useMessage();
  const [leaving, setLeaving] = useState(false);
  const [showRpe, setShowRpe] = useState<boolean | null>(null);
  const [savingUnit, setSavingUnit] = useState(false);
  const { targets, change } = useMuscleTargets(profile, actions, setMessage);

  const withTarget = MUSCLES.filter(m => targets[m]).length;
  const rpe = showRpe ?? profile.showRpe;
  const weekly = activeGoals(goals).find(g => g.type === 'weekly-km');

  const flipRpe = async () => {
    setShowRpe(!rpe);
    try {
      await confirmed(() => actions.updateProfile({ showRpe: !rpe }));
    } catch {
      setMessage({ text: NOT_SAVED });
    } finally {
      setShowRpe(null);
    }
  };
  const save = async (part: Parameters<AppActions['updateProfile']>[0]) => {
    try {
      await confirmed(() => actions.updateProfile(part));
      setMessage({ text: 'Saved' });
      return true;
    } catch {
      setMessage({ text: NOT_SAVED });
      return false;
    }
  };
  const changeUnit = async (unit: Unit) => {
    setSavingUnit(true);
    await save({ unit });
    setSavingUnit(false);
  };
  const download = () => { downloadOwnBackup(data, today); setMessage({ text: 'Your file is being downloaded' }); };

  return (
    <>
      <main className={view === 'settings' ? COLUMN : 'hidden'}>
        <BackTo label="Home" onClick={() => back(HOME)} />
        <h1 className={TITLE}>Settings</h1>
        <section className={CARD}>
          <h2 className="text-lg font-bold">You</h2>
          <SavedField label="Name" saved={profile.name} check={nameError} onSave={name => save({ name: name.trim() })} />
          <span className="font-semibold">Weight unit</span>
          <UnitChoice unit={profile.unit} disabled={savingUnit} onChange={changeUnit} />
          <p className="text-sm text-dim">Changes only how weights are shown and typed. Your saved weights stay the same.</p>
        </section>
        <section className={CARD}>
          <h2 className="text-lg font-bold">Logging</h2>
          <button type="button" role="switch" aria-checked={rpe} disabled={showRpe !== null} onClick={flipRpe} className="flex min-h-14 items-center justify-between gap-4 text-left">
            <span className="flex flex-col"><span className="font-semibold">Show RPE</span><span className="text-sm text-dim">How hard each set was. Needed for the estimated maximum.</span></span>
            <span aria-hidden="true" className={`flex h-8 w-14 flex-none items-center rounded-full p-1 ${rpe ? 'justify-end bg-main' : 'justify-start bg-line'}`}><span className={`size-6 rounded-full ${rpe ? 'bg-on-main' : 'bg-ink'}`} /></span>
          </button>
        </section>
        <section className={CARD}>
          <h2 className="text-lg font-bold">Weekly targets</h2>
          <Row title="Sets per muscle" text={withTarget === 0 ? 'No targets yet' : `${plural(withTarget, 'muscle')} ${withTarget === 1 ? 'has' : 'have'} a target`} onClick={() => go({ tab: 'Home', view: 'targets' })} />
          {weekly ? <Row title={`Running, ${formatNumber(weekly.target)} km per week`} text="Comes from your goal. Open it to change it." onClick={() => go({ tab: 'Progress', view: 'goal', id: weekly.id })} /> : (
            <SavedField label="Running, km per week" decimal placeholder="No target" saved={profile.weeklyKmTarget ? formatNumber(profile.weeklyKmTarget) : ''}
              check={typed => (typed.trim() === '' || (LIMITS.distanceKm.ok(parseNumber(typed))) ? '' : 'Enter the kilometres as a number, such as 20')}
              onSave={typed => save({ weeklyKmTarget: typed.trim() === '' ? 0 : parseNumber(typed) })} />
          )}
        </section>
        <section className={CARD}>
          <h2 className="text-lg font-bold">Your data</h2>
          <Row title="Download my data" text="A file with everything you saved" onClick={download} />
          <Row title="Import a backup" text="Bring in data from the old app" onClick={() => go({ tab: 'Home', view: 'import' })} />
        </section>
        <section className={CARD}>
          <h2 className="text-lg font-bold">Account</h2>
          {account.email && <p className="text-sm text-dim wrap-anywhere">Signed in as {account.email}</p>}
          <Row title="Log out" onClick={() => (unfinished ? setLeaving(true) : account.logOut())} />
          <Row title="Delete my account" danger onClick={() => go({ tab: 'Home', view: 'delete' })} />
        </section>
      </main>

      {view === 'targets' && (
        <main className={COLUMN}>
          <BackTo label="Settings" onClick={() => back(SETTINGS)} />
          <h1 className={TITLE}>Sets per muscle</h1>
          <p className="text-dim">Work sets per week. Helper muscles count as half a set. Leave out muscles you don’t want to track.</p>
          <ul>
            {MUSCLES.map(m => (
              <li key={m} className="flex min-h-15 items-center justify-between gap-2 border-b border-line">
                <span className="font-semibold">{m}</span><TargetStepper name={m} target={targets[m]} onChange={by => change(m, by)} />
              </li>
            ))}
          </ul>
        </main>
      )}

      <ImportScreens view={view} go={go} back={back} data={data} today={today} actions={actions} />

      {view === 'delete' && <DeleteAccount onBack={() => back(SETTINGS)} onDownload={download} onDelete={account.deleteAccount} />}

      {message && <Toast text={message.text} />}
      {leaving && (
        <AskDialog title="Log out now?" text={`${unfinished} isn’t saved yet. It stays on this device, and you see it again when you log in here.`} yes="Log out" look="outline"
          onYes={() => { setLeaving(false); account.logOut(); }} onNo={() => setLeaving(false)} />
      )}
    </>
  );
}

const Row = ({ title, text, danger = false, onClick }: { title: ReactNode; text?: string; danger?: boolean; onClick: () => void }) => (
  <button type="button" onClick={onClick} className={`flex min-h-13 items-center justify-between gap-3 text-left ${danger ? 'text-danger' : ''}`}>
    <span className="flex flex-col"><span className="font-semibold">{title}</span>{text && <span className="text-sm text-dim">{text}</span>}</span><Icon name="next" />
  </button>
);

/** A text that is saved with its own button, which appears after a change. */
function SavedField({ label, saved, placeholder, decimal = false, check, onSave }: {
  label: string;
  saved: string;
  placeholder?: string;
  decimal?: boolean;
  check: (typed: string) => string;
  onSave: (typed: string) => Promise<boolean>;
}) {
  const [typed, setTyped] = useState(saved);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // Also follows a change made on another device.
  useEffect(() => { setTyped(saved); setError(''); }, [saved]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = check(typed);
    setError(problem);
    if (problem || saving) return;
    setSaving(true);
    if (await onSave(typed)) setTyped(typed.trim());
    setSaving(false);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-2">
      <label className="flex flex-col gap-2 font-semibold">{label}
        <input value={typed} maxLength={100} autoComplete="off" inputMode={decimal ? 'decimal' : undefined} placeholder={placeholder} aria-invalid={!!error}
          onChange={e => { setTyped(e.target.value); setError(''); }} className={`${FIELD} h-13! text-lg ${error ? 'border-danger!' : ''}`} />
      </label>
      {error && <p role="alert" className="text-[0.9375rem] font-semibold text-danger">{error}</p>}
      {typed.trim() !== saved && (
        <div className="grid grid-cols-2 gap-2">
          <Button look="small" onClick={() => { setTyped(saved); setError(''); }}>Cancel</Button>
          <Button look="small" type="submit" disabled={saving} className="border-ink!">{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      )}
    </form>
  );
}

const WORD = 'DELETE';

function DeleteAccount({ onBack, onDownload, onDelete }: { onBack: () => void; onDownload: () => void; onDelete: AccountActions['deleteAccount'] }) {
  const [word, setWord] = useState('');
  const [state, setState] = useState<'' | 'deleting' | 'cancelled' | 'failed'>('');
  const remove = async () => {
    setState('deleting');
    try {
      if (!(await onDelete())) setState('cancelled');
    } catch {
      setState('failed');
    }
  };
  return (
    <>
      <main className={COLUMN}>
        <BackTo label="Cancel" onClick={onBack} />
        <h1 className={TITLE}>Delete your account?</h1>
        <p className="text-dim">All your workouts, weights, plans and goals are deleted for good. Nobody can bring them back, not even the owner.</p>
        <section className={CARD}>
          <h2 className="text-lg font-bold">Want to keep a copy?</h2>
          <Button look="outline" onClick={onDownload}>Download my data</Button>
        </section>
        <label className="flex flex-col gap-2 font-semibold">Type {WORD} to confirm
          <input value={word} autoComplete="off" autoCapitalize="characters" onChange={e => setWord(e.target.value)} className={`${FIELD} h-13! text-lg`} />
        </label>
        <p className="text-dim">Google asks you to sign in once more, to be sure it is you.</p>
      </main>
      <BottomBar>
        {state === 'cancelled' && <p role="status" className="pb-2.5 font-semibold">Nothing was deleted, because you didn’t sign in again.</p>}
        {state === 'failed' && <p role="alert" className="pb-2.5 font-semibold text-danger">Not everything was deleted. Check your connection and try again.</p>}
        <Button look="danger" className="disabled:opacity-45" disabled={word.trim() !== WORD || state === 'deleting'} onClick={remove}>{state === 'deleting' ? 'Deleting…' : 'Delete my account'}</Button>
      </BottomBar>
    </>
  );
}
