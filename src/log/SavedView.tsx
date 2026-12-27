import { useUnit } from '../app/unit';
import { setsPerMuscle } from '../training/calculations';
import { Catalog } from '../training/catalog';
import { newRecords } from '../training/records';
import { Workout } from '../training/workout';
import { countWorkSets, describeRecord, formatDay } from './format';
import { Button, NARROW, PAGE } from './ui';

export function SavedView({ workout, workouts, catalog, today, onEdit, onDone }: {
  workout: Workout;
  workouts: Workout[];
  catalog: Catalog;
  today: string;
  onEdit: () => void;
  onDone: () => void;
}) {
  const unit = useUnit();
  const facts = [
    [countWorkSets(workout), 'work sets'],
    [workout.durationMin ?? '–', 'minutes'],
    [workout.hardness === undefined ? '–' : `${workout.hardness}/10`, 'hardness'],
  ];
  const muscles = Object.entries(setsPerMuscle(workout.sets.flatMap(s => {
    const exercise = catalog.get(s.exerciseId);
    return exercise ? [{ exercise, sets: [{ setType: s.setType ?? 'Work' }] }] : [];
  }))).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <main className={`${PAGE} ${NARROW} gap-[1.625rem] pt-8 pb-6`}>
        <div role="status" className="flex flex-col gap-1">
          <h1 className="text-[2.125rem] leading-tight font-extrabold text-main">Workout saved</h1>
          <span className="text-dim">{workout.name}, {formatDay(workout.date, today)}</span>
        </div>
        <dl className="grid grid-cols-3 gap-3">
          {facts.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-dim">{label}</dt>
              <dd className="text-[2rem] leading-tight font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
        {newRecords(workout, workouts, catalog.loadOf).map(r => {
          const text = describeRecord(r, unit);
          return (
            <div key={r.exerciseId} className="flex flex-col gap-0.5 rounded-2xl border-2 border-main px-4 py-3.5">
              <span className="font-semibold text-main">New record</span>
              <span className="text-[1.375rem] leading-tight font-extrabold">{catalog.nameOf(r.exerciseId)}, {text.now}</span>
              <span className="text-sm text-dim">{text.before}</span>
            </div>
          );
        })}
        {muscles.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Sets per muscle in this workout</h2>
            <ul className="flex flex-col gap-3">
              {muscles.map(([name, sets]) => (
                <li key={name} className="grid grid-cols-[6rem_1fr_2.25rem] items-center gap-2.5 text-[0.9375rem]">
                  <span>{name}</span>
                  <span className="h-3.5 overflow-hidden rounded bg-card"><span className="block h-full bg-main" style={{ width: `${(sets / muscles[0][1]) * 100}%` }} /></span>
                  <span className="text-right font-bold">{sets}</span>
                </li>
              ))}
            </ul>
            <span className="text-sm text-dim">Main muscles count as 1 set, helper muscles as half. Warm-ups don’t count.</span>
          </section>
        )}
      </main>
      <footer className={`${NARROW} grid grid-cols-2 gap-2.5 px-4 pt-2.5 pb-4`}>
        <Button look="outline" onClick={onEdit}>Edit</Button>
        <Button look="main" onClick={onDone}>Done</Button>
      </footer>
    </>
  );
}
