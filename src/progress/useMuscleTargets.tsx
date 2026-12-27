import { useState } from 'react';
import { AppActions, NOT_SAVED } from '../app/types';
import { plural } from '../log/format';
import { Button } from '../log/ui';
import { Muscle } from '../training/exerciseLibrary';
import { confirmed } from '../training/storage';
import { Profile } from '../training/workout';

const MOST_SETS = 40;

export function useMuscleTargets(profile: Profile, actions: AppActions, onMessage: (message: { text: string }) => void) {
  /** Shown at once, while the change is still being saved. */
  const [pending, setPending] = useState<Partial<Record<Muscle, number>> | null>(null);
  const targets = pending ?? profile.muscleTargets ?? {};

  const change = async (m: Muscle, by: number) => {
    const { [m]: old = 0, ...others } = targets;
    const target = Math.min(MOST_SETS, Math.max(0, old + by));
    const next = target > 0 ? { ...others, [m]: target } : others;
    setPending(next);
    try {
      await confirmed(() => actions.updateProfile({ muscleTargets: next }));
    } catch {
      onMessage({ text: NOT_SAVED });
    } finally {
      // A later tap has its own answer to wait for.
      setPending(now => (now === next ? null : now));
    }
  };
  return { targets, change };
}

/** Minus and plus around the number. With a name, screen readers hear which muscle it is for. */
export function TargetStepper({ target = 0, name = '', onChange }: { target?: number; name?: string; onChange: (by: number) => void }) {
  const button = (by: 1 | -1, off: boolean) => (
    <Button look="icon" className="rounded-xl bg-field text-xl font-bold" aria-label={`One set ${by < 0 ? 'less' : 'more'}${name && ` for ${name}`}`} disabled={off} onClick={() => onChange(by)}>{by < 0 ? '−' : '+'}</Button>
  );
  return (
    <span className="flex items-center gap-1.5">
      {button(-1, target === 0)}
      <span aria-live="polite" className={`min-w-18 text-center font-semibold ${target ? '' : 'text-dim'}`}>{target ? plural(target, 'set') : 'No target'}</span>
      {button(1, target >= MOST_SETS)}
    </span>
  );
}
