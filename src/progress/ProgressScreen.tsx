import { AppActions } from '../app/types';
import { PAGE, TITLE, WIDE } from '../log/ui';
import { WeightSection } from './WeightSection';
import { WeightDay } from '../training/bodyWeight';

/** Muscles, Strength, Running and Goals follow. Then this screen also needs the buttons to choose a section. */
export function ProgressScreen({ weights, today, actions }: { weights: WeightDay[]; today: string; actions: AppActions }) {
  return (
    <main className={`${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6`}>
      <h1 className={TITLE}>Progress</h1>
      <WeightSection weights={weights} today={today} actions={actions} />
    </main>
  );
}
