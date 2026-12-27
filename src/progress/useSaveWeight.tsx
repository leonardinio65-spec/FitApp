import { useState } from 'react';
import { AppActions, NOT_SAVED } from '../app/types';
import { useUnit } from '../app/unit';
import { formatBodyWeight, formatDay } from '../log/format';
import { Message } from '../log/hooks';
import { AskDialog } from '../log/ui';
import { bigJump, parseBodyWeight, WEIGHT_ERROR, WeightDay } from '../training/bodyWeight';
import { confirmed } from '../training/storage';

/** Checks and saves a typed weight. Home and Progress use it, so both have the same rules. */
export function useSaveWeight({ weights, today, actions, onMessage }: {
  weights: WeightDay[]; today: string; actions: AppActions; onMessage: (message: Message) => void;
}) {
  const unit = useUnit();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState<{ title: string; text: string; go: () => void } | null>(null);

  /** `from` is the day being edited. When the day changes, the entry moves. */
  const save = (typed: string, day: string, onSaved: () => void, from?: string) => {
    if (saving) return;
    // An entry that was opened and not retyped keeps its exact weight.
    const opened = weights.find(w => w.day === (from ?? day));
    const kg = opened && typed === formatBodyWeight(opened.kg, unit) ? opened.kg : parseBodyWeight(typed, unit);
    if (kg === null) return setError(WEIGHT_ERROR[unit]);
    if (!day) return setError('Choose a day');
    if (day > today) return setError('The date is in the future');
    setError('');

    const go = async () => {
      setAsking(null);
      setSaving(true);
      const replaces = weights.some(w => w.day === day);
      try {
        await confirmed(() => actions.saveWeight({ day, kg }, from));
        onSaved();
        onMessage({ text: replaces || from ? 'Weight changed' : 'Weight saved' });
      } catch {
        onMessage({ text: NOT_SAVED });
      } finally {
        setSaving(false);
      }
    };
    const other = bigJump(weights.filter(w => w.day !== from), day, kg);
    if (other) {
      setAsking({ title: `Is ${formatBodyWeight(kg, unit)} ${unit} correct?`, text: `Your weight on ${formatDay(other.day, today)} was ${formatBodyWeight(other.kg, unit)} ${unit}.`, go });
    } else go();
  };

  const dialog = asking && (
    <AskDialog title={asking.title} text={asking.text} no="Change it" yes="Yes, save it" look="outline" onYes={asking.go} onNo={() => setAsking(null)} />
  );
  return { save, saving, error, clearError: () => setError(''), dialog };
}
