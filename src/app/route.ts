import { useCallback, useEffect, useState } from 'react';

export type Tab = 'Home' | 'Progress' | 'Log' | 'History' | 'Exercises';
/** Which screen is open. `id` is the workout, exercise or goal it shows. */
export interface Route { tab: Tab; view: string; id?: string }

interface Entry { route: Route; from?: Route }

const same = (a: Route | undefined, b: Route) => a?.tab === b.tab && a.view === b.view && a.id === b.id;

/**
 * Keeps the open screen in the browser history, so the phone's Back button
 * goes to the previous screen and not out of the app.
 */
export function useRoute(first: Route) {
  const [entry, setEntry] = useState<Entry>({ route: first });

  useEffect(() => {
    const onPop = (e: PopStateEvent) => setEntry(e.state?.fitapp ?? { route: first });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [first]);

  const { route, from } = entry;

  const go = useCallback((next: Route) => {
    if (same(route, next)) return;
    const entered: Entry = { route: next, from: route };
    try {
      history.pushState({ fitapp: entered }, '');
    } catch {
      // Some embedded pages forbid it. The buttons in the app still work.
    }
    setEntry(entered);
  }, [route]);

  /** Goes to the screen above. Uses the browser's Back when that is where the user came from. */
  const back = useCallback((to: Route) => {
    if (same(from, to) && history.state?.fitapp) history.back();
    else go(to);
  }, [from, go]);

  return { route, go, back };
}
