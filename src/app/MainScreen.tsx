import '@fontsource-variable/archivo/index.css';
import { useCallback, useMemo, useRef, useState } from 'react';
import logo from '../assets/logo-on-dark.svg';
import { ExercisesScreen } from '../exercises/ExercisesScreen';
import { HomeScreen } from '../home/HomeScreen';
import { HistoryScreen } from '../history/HistoryScreen';
import { dayOf } from '../log/format';
import { useKeyboardOpen } from '../log/hooks';
import { LogScreen, LogScreenHandle, LogView } from '../log/LogScreen';
import { PlansScreen, PlansScreenHandle } from '../plans/PlansScreen';
import { ReceivedPlan } from '../plans/SharePlan';
import { ProgressScreen, ProgressScreenHandle } from '../progress/ProgressScreen';
import { buildCatalog } from '../training/catalog';
import { editWorkout, repeatWorkout, startFromPlan } from '../training/draft';
import { Route, Tab, useRoute } from './route';
import { SettingsScreens } from '../settings/SettingsScreens';
import { AccountActions, AppActions, AppData } from './types';
import { UnitContext } from './unit';

const HOME: Route = { tab: 'Home', view: 'home' };
const PROGRESS: Route = { tab: 'Progress', view: 'muscles' };
const START: Route = { tab: 'Log', view: 'start' };
const TABS: { tab: Tab; root: Route; icon: string }[] = [
  { tab: 'Home', root: HOME, icon: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z' },
  { tab: 'Progress', root: PROGRESS, icon: 'M4 20h16M5 15l5-5 3 3 6-7' },
  { tab: 'Log', root: START, icon: 'M12 5v14M5 12h14' },
  { tab: 'History', root: { tab: 'History', view: 'list' }, icon: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z' },
  { tab: 'Exercises', root: { tab: 'Exercises', view: 'list' }, icon: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10' },
];

/** Everything after sign-in. It gets its data as props, so it isn't tied to a database. */
export function MainScreen({ uid, data, actions, account }: { uid: string; data: AppData; actions: AppActions; account: AccountActions }) {
  const { workouts, plans, exercises, profile } = data;
  const { route, go, back } = useRoute(HOME);
  const [status, setStatus] = useState({ unfinished: '', entering: false });
  const keyboardOpen = useKeyboardOpen();
  const log = useRef<LogScreenHandle>(null);
  const progress = useRef<ProgressScreenHandle>(null);
  const planList = useRef<PlansScreenHandle>(null);
  const catalog = useMemo(() => buildCatalog(exercises, profile.hiddenExercises), [exercises, profile.hiddenExercises]);
  const today = dayOf(new Date());

  const inSettings = route.tab === 'Home' && route.view !== 'home';
  const inPlans = route.tab === 'Log' && route.view.startsWith('plan');
  const inLog = route.tab === 'Log' && !inPlans;
  const goLog = useCallback((view: LogView) => go({ tab: 'Log', view }), [go]);
  const backLog = useCallback((view: LogView) => back({ tab: 'Log', view }), [back]);
  const openExercise = (id: string) => go({ tab: 'Exercises', view: 'one', id });
  const newExercise = () => go({ tab: 'Exercises', view: 'form' });

  const tabs = (wide: boolean) => TABS.map(({ tab, root, icon }) => {
    const on = tab === route.tab;
    return (
      <button key={tab} type="button" aria-current={on ? 'page' : undefined} onClick={() => go(root)}
        className={`relative flex items-center font-semibold ${on ? 'text-main' : 'text-dim'} ${wide
          ? `min-h-12 gap-3 rounded-xl px-3 ${on ? 'bg-field' : ''}` : 'min-h-13 flex-col justify-center gap-1 text-[0.8125rem]'}`}>
        <svg aria-hidden="true" className="size-[1.375rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
        {tab}
        {tab === 'Log' && status.unfinished && (
          <span role="img" aria-label="Unfinished workout" className={`size-[0.5625rem] rounded-full bg-second ${wide ? '' : 'absolute top-1 left-[calc(50%+0.75rem)]'}`} />
        )}
      </button>
    );
  });

  // Every screen stays mounted, so changing tabs never loses what was typed.
  const pane = (on: boolean) => (on ? 'relative flex min-h-0 flex-1 flex-col' : 'hidden');

  return (
    <UnitContext value={profile.unit}>
      <div className="flex h-dvh bg-app font-app leading-[1.35] text-ink tabular-nums scheme-dark [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-main [&_button]:cursor-pointer [&_button:disabled]:cursor-default">
        <nav aria-label="Main" className="hidden w-50 flex-none flex-col gap-1 bg-card px-3 py-6 lg:flex">
          <img src={logo} alt="FitApp" className="mx-3 mb-5 w-35" />
          {tabs(true)}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className={pane(route.tab === 'Home')}>
            <HomeScreen shown={!inSettings} data={data} catalog={catalog} today={today} unfinished={status.unfinished} actions={actions}
              onLog={() => goLog(status.unfinished ? 'workout' : 'start')} onWeight={() => go({ tab: 'Progress', view: 'weight' })} onOpenExercise={openExercise}
              onGoal={id => go({ tab: 'Progress', view: 'goal', id })} onNewGoal={() => progress.current?.newGoal()} onSettings={() => go({ tab: 'Home', view: 'settings' })} />
            <SettingsScreens view={inSettings ? route.view : ''} go={go} back={back} data={data} today={today} actions={actions} account={account} unfinished={status.unfinished} />
          </div>
          <div className={pane(route.tab === 'Progress')}>
            <ProgressScreen ref={progress} route={route} go={go} back={back} data={data} catalog={catalog} today={today} actions={actions} onOpenExercise={openExercise} />
          </div>
          <div className={pane(inLog)}>
            <LogScreen ref={log} uid={uid} workouts={workouts} plans={plans} catalog={catalog} showRpe={profile.showRpe}
              view={inLog ? route.view as LogView : 'start'} go={goLog} back={backLog} onSave={actions.saveWorkout} onStatus={setStatus}
              onPlans={() => go({ tab: 'Log', view: 'plans' })} onNewExercise={newExercise} />
          </div>
          <div className={pane(inPlans)}>
            <PlansScreen ref={planList} active={inPlans} view={route.view} go={go} back={back} plans={plans} exercises={exercises} workouts={workouts} catalog={catalog} today={today}
              actions={actions} onStart={plan => log.current?.open(startFromPlan(plan, today, workouts))} onNewExercise={newExercise} />
          </div>
          <div className={pane(route.tab === 'History')}>
            <HistoryScreen route={route} go={go} back={back} workouts={workouts} catalog={catalog} today={today} actions={actions}
              onOpenExercise={openExercise} onEdit={w => log.current?.open(editWorkout(w))} onRepeat={w => log.current?.open(repeatWorkout(w, today))}
              onSaveAsPlan={w => planList.current?.openFrom(w)} />
          </div>
          <div className={pane(route.tab === 'Exercises')}>
            <ExercisesScreen active={route.tab === 'Exercises'} route={route} go={go} back={back} workouts={workouts} exercises={exercises}
              hidden={profile.hiddenExercises ?? []} catalog={catalog} today={today} actions={actions} onSetGoal={id => progress.current?.newGoal(id)} />
          </div>
          <ReceivedPlan catalog={catalog} actions={actions} onAdded={() => go({ tab: 'Log', view: 'plans' })} />
          {!keyboardOpen && !(inLog && status.entering) && (
            <nav aria-label="Main" className="grid flex-none grid-cols-5 border-t border-line bg-card px-1 pt-1.5 pb-3.5 lg:hidden">{tabs(false)}</nav>
          )}
        </div>
      </div>
    </UnitContext>
  );
}
