import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Keeps the current view in the browser history, so the phone's Back button
 * goes to the previous view and not out of the app.
 */
export function useViewHistory<V extends string>(first: V) {
  const [view, setView] = useState<V>(first);
  const depth = useRef(0);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      depth.current = Math.max(0, depth.current - 1);
      setView(e.state?.logView ?? first);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [first]);

  const go = useCallback((next: V) => {
    try {
      history.pushState({ logView: next }, '');
      depth.current++;
    } catch {
      // Some embedded pages forbid it. The buttons in the app still work.
    }
    setView(next);
  }, []);

  /** Goes to `fallback` when there is nothing to go back to. */
  const back = useCallback((fallback: V) => {
    if (depth.current > 0) history.back();
    else setView(fallback);
  }, []);

  return { view, go, back };
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/** The on-screen keyboard makes the visible part of the page much smaller. */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setOpen(viewport.scale < 1.1 && window.innerHeight - viewport.height > 150);
    viewport.addEventListener('resize', update);
    return () => viewport.removeEventListener('resize', update);
  }, []);
  return open;
}

export interface Message { text: string; undo?: () => void }

/** One message at a time, for 7 seconds. */
export function useMessage() {
  const [message, setMessage] = useState<Message | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 7000);
    return () => clearTimeout(timer);
  }, [message]);
  return [message, setMessage] as const;
}
