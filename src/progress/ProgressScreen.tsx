import { useEffect, useRef, useState } from 'react';
import { Route } from '../app/route';
import { AppActions, AppData } from '../app/types';
import { Choice, PAGE, TITLE, WIDE } from '../log/ui';
import { Catalog } from '../training/catalog';
import { MusclesSection } from './MusclesSection';
import { RunningSection } from './RunningSection';
import { StrengthSection } from './StrengthSection';
import { WeightSection } from './WeightSection';

const SECTIONS = { muscles: 'Muscles', strength: 'Strength', weight: 'Weight', running: 'Running' };
type Section = keyof typeof SECTIONS;

export interface SectionProps {
  data: AppData;
  catalog: Catalog;
  today: string;
  actions: AppActions;
  onOpenExercise: (id: string) => void;
  onOpenWorkout: (id: string) => void;
}

export function ProgressScreen({ route, go, ...rest }: Omit<SectionProps, 'onOpenWorkout'> & { route: Route; go: (route: Route) => void }) {
  const page = useRef<HTMLElement>(null);
  const [section, setSection] = useState<Section>('muscles');
  const wanted = route.tab === 'Progress' ? route.view as Section : section;
  if (wanted !== section) setSection(wanted);
  useEffect(() => { page.current?.scrollTo(0, 0); }, [section]);

  const props: SectionProps = { ...rest, onOpenWorkout: id => go({ tab: 'History', view: 'one', id }) };
  // All sections stay mounted, so a typed weight or a chosen exercise isn't lost.
  const pane = (name: Section) => (name === section ? 'flex flex-col gap-[1.125rem]' : 'hidden');

  return (
    <main ref={page} className={`${PAGE} ${WIDE} gap-[1.125rem] pt-7 pb-6`}>
      <h1 className={TITLE}>Progress</h1>
      <div role="group" aria-label="Section" className="grid flex-none grid-cols-4 gap-1.5">
        {(Object.keys(SECTIONS) as Section[]).map(name => (
          <Choice key={name} on={name === section} className="rounded-xl text-[0.9375rem]" onClick={() => go({ tab: 'Progress', view: name })}>{SECTIONS[name]}</Choice>
        ))}
      </div>
      <div className={pane('muscles')}><MusclesSection {...props} /></div>
      <div className={pane('strength')}><StrengthSection {...props} /></div>
      <div className={pane('weight')}><WeightSection weights={props.data.weights} today={props.today} actions={props.actions} /></div>
      <div className={pane('running')}><RunningSection {...props} /></div>
    </main>
  );
}
