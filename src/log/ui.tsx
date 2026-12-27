import React, { useEffect, useRef } from 'react';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  open: 'M6 15l6-6 6 6',
  closed: 'M6 9l6 6 6-6',
  up: 'M12 20V4M5 11l7-7 7 7',
  down: 'M12 4v16M5 13l7 7 7-7',
  bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  offline: 'M3 3l18 18M5 12a10 10 0 0 1 4-2.5M19 12a10 10 0 0 0-5-2.8M8.5 15.5a5 5 0 0 1 6 0M12 19h.01',
};

export const Icon = ({ name, className = 'size-5' }: { name: keyof typeof PATHS; className?: string }) => (
  <svg aria-hidden="true" className={`${className} flex-none`} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={name === 'more' ? 4 : 2.2} strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name]} /></svg>
);

const BUTTONS = {
  main: 'min-h-14 rounded-2xl bg-main text-on-main text-[1.0625rem] font-extrabold disabled:bg-card disabled:text-dim',
  outline: 'min-h-14 rounded-2xl border-[1.5px] border-line font-bold',
  link: 'min-h-11 font-semibold underline underline-offset-4',
  text: 'min-h-11 font-semibold',
  icon: 'size-11 grid place-items-center disabled:opacity-35',
};

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { look: keyof typeof BUTTONS };

export const Button = ({ look, className = '', ...rest }: ButtonProps) => (
  <button type="button" className={`${BUTTONS[look]} ${className}`} {...rest} />
);

export function Toast({ text, onUndo }: { text: string; onUndo?: () => void }) {
  return (
    <div role="status" className="absolute inset-x-4 bottom-24 z-20 mx-auto flex min-h-13 max-w-[27.5rem] items-center justify-between gap-3 rounded-[0.875rem] bg-ink px-4 py-1 font-semibold text-app">
      <span>{text}</span>
      {onUndo && <Button look="link" className="px-1 font-extrabold" onClick={onUndo}>Undo</Button>}
    </div>
  );
}

export function AskDialog({ title, text, yes, onYes, onNo }: {
  title: string; text: string; yes: string; onYes: () => void; onNo: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="ask-title" onCancel={e => { e.preventDefault(); onNo(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-[23.75rem] rounded-[1.25rem] bg-card p-[1.125rem] font-app text-ink backdrop:bg-black/65">
      <div className="flex flex-col gap-2.5">
        <h2 id="ask-title" className="text-[1.375rem] font-extrabold">{title}</h2>
        <p className="mb-2.5 text-dim">{text}</p>
        <button type="button" onClick={onNo} className="min-h-14 rounded-2xl bg-ink font-extrabold text-app">Cancel</button>
        <Button look="outline" className="border-danger! text-danger" onClick={onYes}>{yes}</Button>
      </div>
    </dialog>
  );
}

/** Filled when chosen, for days, run types and filters. */
export const Choice = ({ on, className = '', ...rest }: { on: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" aria-pressed={on}
    className={`h-11 border-[1.5px] font-semibold ${on ? 'border-ink bg-ink text-app' : 'border-line'} ${className}`} {...rest} />
);

export const FIELD = 'h-12 w-full rounded-[0.625rem] border-[1.5px] border-line bg-field px-3 placeholder:text-dim';
export const PAGE = 'flex min-h-0 flex-1 flex-col overflow-y-auto px-4';
export const NARROW = 'w-full lg:max-w-[37.5rem]';
