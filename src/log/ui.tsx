import React, { useEffect, useId, useRef } from 'react';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  open: 'M6 15l6-6 6 6',
  closed: 'M6 9l6 6 6-6',
  up: 'M12 20V4M5 11l7-7 7 7',
  down: 'M12 4v16M5 13l7 7 7-7',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  check: 'M5 12l5 5 9-10',
  dash: 'M6 12h12',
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
  danger: 'min-h-14 rounded-2xl border-[1.5px] border-danger font-bold text-danger',
  small: 'min-h-11 rounded-xl border-[1.5px] border-line px-3.5 text-[0.9375rem] font-bold',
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

/** A question or a small task on top of the screen. The Escape key closes it too. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-[23.75rem] rounded-[1.25rem] bg-card p-[1.125rem] font-app text-ink backdrop:bg-black/65">
      <div className="flex flex-col gap-2.5">
        <h2 id={id} className="text-[1.375rem] leading-tight font-extrabold wrap-anywhere">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export const AskDialog = ({ title, text, yes, no = 'Cancel', look = 'danger', onYes, onNo }: {
  title: string; text: string; yes: string; no?: string;
  /** Red for deleting and discarding. */
  look?: 'danger' | 'outline';
  onYes: () => void; onNo: () => void;
}) => (
  <Dialog title={title} onClose={onNo}>
    <p className="mb-2.5 text-dim">{text}</p>
    <button type="button" onClick={onNo} className="min-h-14 rounded-2xl bg-ink font-extrabold text-app">{no}</button>
    <Button look={look} onClick={onYes}>{yes}</Button>
  </Dialog>
);

/** Filled when chosen, for days, run types and filters. */
export const Choice = ({ on, className = '', ...rest }: { on: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" aria-pressed={on}
    className={`h-11 border-[1.5px] font-semibold ${on ? 'border-ink bg-ink text-app' : 'border-line'} ${className}`} {...rest} />
);

export const FIELD = 'h-12 w-full rounded-[0.625rem] border-[1.5px] border-line bg-field px-3 placeholder:text-dim';
export const PAGE = 'flex min-h-0 flex-1 flex-col overflow-y-auto px-4';
export const NARROW = 'w-full lg:max-w-[37.5rem]';
/** Centred on a laptop, full width on a phone. */
export const WIDE = 'mx-auto w-full max-w-[65rem] lg:px-8';
/** One narrow column, for settings and forms. */
export const COLUMN = `${PAGE} mx-auto w-full max-w-[38.75rem] gap-[1.125rem] pt-5 pb-6`;
export const CARD = 'flex min-w-0 flex-col gap-2.5 rounded-2xl bg-card p-4';
export const TITLE = 'text-[2rem] leading-[1.12] font-extrabold wrap-anywhere';

export const BackTo = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex min-h-11 items-center gap-1.5 self-start pr-2 font-semibold"><Icon name="back" />{label}</button>
);

/** The main button of a screen, always in reach. */
export const BottomBar = ({ children }: { children: React.ReactNode }) => (
  <footer className="border-t border-line"><div className="mx-auto flex w-full max-w-[65rem] flex-col px-4 pt-2.5 pb-3.5 lg:px-8">{children}</div></footer>
);
