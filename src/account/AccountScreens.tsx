import '@fontsource-variable/archivo/index.css';
import logo from '../assets/logo-on-dark.svg';
import { ReactNode, useState } from 'react';
import { Button } from '../log/ui';

const SCREEN = 'flex h-dvh flex-col bg-app font-app leading-[1.35] text-ink scheme-dark [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-main';

export const Page = ({ children, footer }: { children: ReactNode; footer: ReactNode }) => (
  <div className={SCREEN}>
    <main className="mx-auto flex min-h-0 w-full max-w-[30rem] flex-1 flex-col gap-[1.375rem] overflow-y-auto px-4 py-6">{children}</main>
    <footer className="mx-auto flex w-full max-w-[30rem] flex-col gap-2.5 px-4 pt-2.5 pb-5">{footer}</footer>
  </div>
);

/** Google asks for its own colours on this button. */
const GoogleIcon = () => (
  <svg aria-hidden="true" className="size-5" viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Closing the Google window is a choice, not a mistake, so it gets no message. */
function signInError(code?: string): string {
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  if (code === 'auth/popup-blocked') return 'Your browser blocked the Google window. Allow pop-ups for this page and try again.';
  if (code === 'auth/unauthorized-domain') return 'This web address isn’t allowed in Firebase yet. The owner has to add it.';
  return 'Google sign-in didn’t work. Check your internet and try again.';
}

export function SignInScreen({ onSignIn }: { onSignIn: () => Promise<unknown> }) {
  const [error, setError] = useState('');
  const signIn = async () => {
    setError('');
    try {
      await onSignIn();
    } catch (e) {
      setError(signInError((e as { code?: string }).code));
    }
  };
  return (
    <div className={`${SCREEN} relative isolate overflow-y-auto`}>
      {/* The three bars of the logo, very large and dark, running off the corner. */}
      <svg aria-hidden="true" viewBox="0 0 93 76" className="pointer-events-none fixed -right-[25vw] -bottom-[12vh] -z-10 w-[110vw] max-w-3xl fill-card/70">
        <path d="M19 0H93L87.8 21H13.8ZM12.1 27.5H65.1L59.9 48.5H6.9ZM5.2 55H28.2L23 76H0Z" />
      </svg>
      <main className="m-auto flex w-full max-w-[26rem] flex-col items-center gap-10 px-6 py-10 text-center">
        <h1><img src={logo} alt="FitApp" className="w-62.5" /></h1>
        <div className="flex flex-col gap-3">
          <p className="text-[1.75rem] leading-tight font-extrabold text-balance">Train first. Log it after.</p>
          <p className="text-lg text-balance text-dim">Your sets, runs and body weight in one place, with progress you can check.</p>
        </div>
        <div className="flex w-full flex-col gap-3.5">
          {error && <p role="alert" className="text-[0.9375rem] font-semibold text-danger">{error}</p>}
          <button type="button" onClick={signIn} className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-ink text-[1.0625rem] font-bold text-app"><GoogleIcon />Continue with Google</button>
          <p className="text-sm text-balance text-dim">FitApp is private. You need an invitation from the owner.</p>
        </div>
      </main>
    </div>
  );
}

/** onCheck answers whether the address is on the list now. */
export function GuestScreen({ email, onCheck, onLogOut }: { email: string; onCheck: () => Promise<boolean>; onLogOut: () => void }) {
  const [state, setState] = useState<'' | 'checking' | 'no' | 'failed'>('');
  const check = async () => {
    setState('checking');
    try {
      setState((await onCheck()) ? '' : 'no');
    } catch {
      setState('failed');
    }
  };
  return (
    <Page footer={<>
      <Button look="main" disabled={state === 'checking'} onClick={check}>{state === 'checking' ? 'Checking…' : 'Check again'}</Button>
      <Button look="outline" onClick={onLogOut}>Log out</Button>
    </>}>
      <h1 className="text-[1.875rem] leading-tight font-extrabold">You’re almost in</h1>
      <p className="text-dim">This app has a guest list, and your address isn’t on it yet. Send it to the owner and ask to be added.</p>
      <div className="flex flex-col gap-2.5 rounded-2xl bg-card p-4">
        <span className="text-sm text-dim">You signed in as</span>
        <span className="text-xl font-bold wrap-anywhere">{email}</span>
      </div>
      {state === 'no' && <p role="status" className="font-semibold">Not on the list yet. Try again after the owner has added you.</p>}
      {state === 'failed' && <p role="alert" className="font-semibold text-danger">Couldn’t check. Look at your internet and try again.</p>}
    </Page>
  );
}

export function LoadFailedScreen({ onRetry, onLogOut }: { onRetry: () => void; onLogOut: () => void }) {
  return (
    <Page footer={<>
      <Button look="main" onClick={onRetry}>Try again</Button>
      <Button look="outline" onClick={onLogOut}>Log out</Button>
    </>}>
      <h1 className="text-[1.875rem] leading-tight font-extrabold">Your data didn’t load</h1>
      <p className="text-dim">Check your internet and try again. Nothing is lost.</p>
    </Page>
  );
}

/** Grey shapes in the place of the cards. */
export const LoadingScreen = () => (
  <Page footer={null}>
    <p role="status" className="sr-only">Loading</p>
    {['h-9 w-44', 'h-14', 'h-[4.25rem]', 'h-52'].map(size => (
      <div key={size} className={`${size} rounded-2xl bg-card motion-safe:animate-pulse`} />
    ))}
  </Page>
);
