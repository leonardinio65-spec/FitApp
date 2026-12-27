import { useCallback, useEffect, useRef, useState } from 'react';
import { AppActions, NOT_SAVED } from '../app/types';
import { plural } from '../log/format';
import { Button, Dialog, FIELD } from '../log/ui';
import { Catalog } from '../training/catalog';
import { acceptPlan, linkOf, readLink, SharedPlan } from '../training/sharedPlan';
import { confirmed } from '../training/storage';
import { CustomExercise, Plan } from '../training/workout';

/** Shows the link of a plan, to copy or to send with another app. */
export function ShareDialog({ plan, catalog, own, onClose }: { plan: Plan; catalog: Catalog; own: CustomExercise[]; onClose: () => void }) {
  const link = linkOf(plan, catalog, own, location.origin + location.pathname);
  const field = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Link copied. Paste it into a message.');
    } catch {
      field.current?.select();
      setMessage('Your browser didn’t allow copying. The link is selected, so you can copy it yourself.');
    }
  };
  // Closing the phone's share menu is a choice, not a mistake.
  const send = () => navigator.share({ title: plan.name, url: link }).catch(() => {});

  return (
    <Dialog title={`Share ${plan.name}`} onClose={onClose}>
      <p className="text-dim">A friend who opens this link can add the plan to their own app. They see the exercises, sets and reps, but not your weights.</p>
      <input ref={field} readOnly aria-label="Link to this plan" value={link} onClick={e => e.currentTarget.select()} className={`${FIELD} text-ellipsis`} />
      <p role="status" className="min-h-6 text-[0.9375rem] font-semibold">{message}</p>
      <Button look="main" onClick={copy}>Copy link</Button>
      {'share' in navigator && <Button look="outline" onClick={send}>Send with another app</Button>}
      <Button look="text" onClick={onClose}>Close</Button>
    </Dialog>
  );
}

/** Asks about a plan when the app was opened with a friend's link. Nothing is added without a tap. */
export function ReceivedPlan({ catalog, actions, onAdded }: { catalog: Catalog; actions: AppActions; onAdded: () => void }) {
  const [hash, setHash] = useState(location.hash);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Made once, so trying again after a lost connection adds no second copy. */
  const accepted = useRef<ReturnType<typeof acceptPlan>>(null);

  useEffect(() => {
    const onChange = () => { accepted.current = null; setFailed(false); setHash(location.hash); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const close = useCallback(() => {
    history.replaceState(history.state, '', location.pathname + location.search);
    setHash('');
  }, []);

  if (!hash.startsWith('#plan=')) return null;
  const shared = readLink(hash, catalog);
  if (!shared) {
    return (
      <Dialog title="This link doesn’t work" onClose={close}>
        <p className="mb-2.5 text-dim">The plan in it can’t be read. Part of the link may be missing. Ask your friend to send it again.</p>
        <Button look="main" onClick={close}>OK</Button>
      </Dialog>
    );
  }

  const add = async () => {
    accepted.current ??= acceptPlan(shared, catalog);
    const { plan, exercises } = accepted.current;
    setSaving(true);
    setFailed(false);
    try {
      // The exercises first, so the plan never points to one that doesn't exist.
      for (const exercise of exercises) await confirmed(() => actions.saveExercise(exercise));
      await confirmed(() => actions.savePlan(plan));
      close();
      onAdded();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title={`Add “${shared.name}” to your plans?`} onClose={() => { if (!saving) close(); }}>
      <p className="text-dim">Someone shared this plan with you. Weights are filled in from your own training.</p>
      <ul className="mb-2.5 max-h-[40dvh] overflow-y-auto rounded-xl bg-field px-3">
        {shared.items.map((item, i) => (
          <li key={i} className="flex justify-between gap-3 border-line py-2 not-first:border-t">
            <span className="min-w-0 font-semibold wrap-anywhere">{nameOf(shared, item.exercise, catalog)}</span>
            {item.sets.length > 0 && <span className="flex-none text-dim">{plural(item.sets.filter(s => s.setType !== 'Warm-up').length, 'work set')}</span>}
          </li>
        ))}
      </ul>
      {failed && <p role="alert" className="font-semibold text-danger">{NOT_SAVED}</p>}
      <Button look="main" disabled={saving} onClick={add}>{saving ? 'Adding…' : 'Add plan'}</Button>
      <Button look="text" disabled={saving} onClick={close}>No, thanks</Button>
    </Dialog>
  );
}

const nameOf = (shared: SharedPlan, exercise: string | number, catalog: Catalog) =>
  typeof exercise === 'number' ? shared.own[exercise].name : catalog.nameOf(exercise);
