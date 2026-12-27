import { Draft, Issue } from '../training/draft';
import { parseNumber } from '../training/units';
import { plural } from './format';
import { Button, FIELD, NARROW, PAGE } from './ui';

const WORDS = ['', 'Very easy', 'Easy', 'Moderate', 'Somewhat hard', 'Hard', 'Hard', 'Very hard', 'Very hard', 'Almost everything I had', 'Everything I had'];

export function FinishView({ draft, workSets, issues, saving, failed, onChange, onBack, onSave }: {
  draft: Draft;
  workSets: number;
  issues: Issue[];
  saving: boolean;
  failed: boolean;
  onChange: (change: (draft: Draft) => Draft) => void;
  onBack: () => void;
  onSave: () => void;
}) {
  const setMinutes = (step: number) => onChange(d => {
    const now = parseNumber(d.durationMin);
    return { ...d, durationMin: String(now > 0 ? Math.min(1440, Math.max(5, now + step)) : 60) };
  });
  const messageFor = (field: Issue['field']) => issues.find(i => i.field === field)?.message;

  return (
    <>
      <main className={`${PAGE} ${NARROW} gap-7 pt-3 pb-6`}>
        <div className="flex flex-col gap-1">
          <Button look="text" className="self-start" disabled={saving} onClick={onBack}>Back to sets</Button>
          <h1 className="text-3xl leading-tight font-extrabold">How was it overall?</h1>
          <span className="text-dim">{draft.name}, {plural(workSets, 'work set')}. Everything here is optional.</span>
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">How hard was the whole workout?</h2>
          <div className="grid grid-cols-5 gap-2">
            {WORDS.slice(1).map((word, i) => {
              const on = draft.hardness === i + 1;
              return (
                <button type="button" key={i} disabled={saving} aria-pressed={on} aria-label={`${i + 1}, ${word}`}
                  onClick={() => onChange(d => ({ ...d, hardness: on ? null : i + 1 }))}
                  className={`h-[3.375rem] rounded-xl text-xl font-bold ${on ? 'bg-main text-on-main' : 'bg-card'}`}>{i + 1}</button>
              );
            })}
          </div>
          <span aria-live="polite" className="font-semibold">
            {draft.hardness ? `${draft.hardness}: ${WORDS[draft.hardness]}` : '1 is very easy, 10 is everything you had'}
          </span>
        </section>

        <section className="flex flex-col gap-3">
          <h2 id="duration" className="text-lg font-bold">How long did it take?</h2>
          <div className="grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2">
            <button type="button" disabled={saving} aria-label="5 minutes less" onClick={() => setMinutes(-5)} className="h-14 rounded-xl bg-card text-2xl font-bold">−</button>
            <div className="flex items-baseline justify-center gap-2">
              <input aria-labelledby="duration" inputMode="numeric" autoComplete="off" disabled={saving} placeholder="–" value={draft.durationMin}
                onChange={e => { const { value } = e.target; onChange(d => ({ ...d, durationMin: value })); }}
                className="h-14 w-24 rounded-xl border-[1.5px] border-line bg-transparent text-center text-[2rem] font-extrabold placeholder:text-dim" />
              <span className="font-semibold text-dim">min</span>
            </div>
            <button type="button" disabled={saving} aria-label="5 minutes more" onClick={() => setMinutes(5)} className="h-14 rounded-xl bg-card text-2xl font-bold">+</button>
          </div>
          {messageFor('durationMin') && <p role="alert" className="text-sm font-semibold text-danger">{messageFor('durationMin')}</p>}
        </section>

        <label className="flex flex-col gap-2.5 text-lg font-bold">Note
          <textarea rows={2} maxLength={500} disabled={saving} placeholder="Anything to remember next time" value={draft.note}
            onChange={e => { const { value } = e.target; onChange(d => ({ ...d, note: value })); }}
            className={`${FIELD} h-auto! bg-card! py-3 text-base font-normal`} />
        </label>
      </main>

      <footer className={`${NARROW} flex flex-col gap-2.5 border-t border-line px-4 pt-2.5 pb-4`}>
        {failed && <p role="alert" className="text-[0.9375rem]"><b className="text-danger">Not saved.</b> Check your connection and try again. Everything you typed is still here.</p>}
        <button type="button" disabled={saving} onClick={onSave} className="min-h-14 rounded-2xl bg-main text-[1.0625rem] font-extrabold text-on-main disabled:opacity-60">
          {saving ? 'Saving...' : failed ? 'Try again' : 'Save workout'}
        </button>
      </footer>
    </>
  );
}
