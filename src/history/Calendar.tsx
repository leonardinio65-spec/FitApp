import { formatDay, MONTHS } from '../log/format';
import { Button, Icon } from '../log/ui';

export const GymMark = () => <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5 flex-none fill-main"><path d="M0 0h10v10H0z" /></svg>;
export const RunMark = () => <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5 flex-none fill-second"><circle cx="5" cy="5" r="5" /></svg>;

/** One month, Monday first. Days with training can be tapped. */
export function Calendar({ month, day, today, marksOf, onMonth, onDay }: {
  /** YYYY-MM */
  month: string;
  day: string;
  today: string;
  marksOf: (day: string) => { gym: boolean; run: boolean };
  onMonth: (month: string) => void;
  onDay: (day: string) => void;
}) {
  const [year, index] = [Number(month.slice(0, 4)), Number(month.slice(5)) - 1];
  const length = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const emptyBefore = (new Date(Date.UTC(year, index, 1)).getUTCDay() + 6) % 7;
  const step = (by: number) => onMonth(new Date(Date.UTC(year, index + by, 1)).toISOString().slice(0, 7));

  return (
    <section aria-label="Calendar" className="flex flex-col gap-2.5 rounded-2xl bg-card p-3">
      <div className="flex items-center justify-between">
        <Button look="icon" aria-label="Previous month" onClick={() => step(-1)}><Icon name="back" /></Button>
        <h2 aria-live="polite" className="text-lg font-bold">{MONTHS[index]} {year}</h2>
        <Button look="icon" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => step(1)}><Icon name="next" /></Button>
      </div>
      <div aria-hidden="true" className="grid grid-cols-7 text-center text-[0.8125rem] font-semibold text-dim">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: emptyBefore }, (_, i) => <span key={`empty-${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, '0')}`;
          const { gym, run } = marksOf(date);
          const what = gym && run ? 'gym and running' : gym ? 'gym' : run ? 'running' : 'no training';
          const frame = date === day ? 'border-ink' : date === today ? 'border-dim' : 'border-transparent';
          return (
            <button type="button" key={date} disabled={!gym && !run} aria-pressed={date === day} aria-label={`${formatDay(date, today)}, ${what}`}
              onClick={() => onDay(date === day ? '' : date)}
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-[0.625rem] border-[1.5px] text-[0.9375rem] font-semibold ${frame} ${gym || run || date === today ? '' : 'text-dim'}`}>
              {i + 1}
              <span className="flex h-2.5 gap-0.5">{gym && <GymMark />}{run && <RunMark />}</span>
            </button>
          );
        })}
      </div>
      <p className="flex gap-[1.125rem] text-sm"><span className="flex items-center gap-1.5"><GymMark />Gym</span><span className="flex items-center gap-1.5"><RunMark />Running</span></p>
    </section>
  );
}
