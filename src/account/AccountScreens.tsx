import '@fontsource-variable/archivo/index.css';
import logo from '../assets/logo-on-dark.svg';
import { ReactNode, useState } from 'react';
import { Button } from '../log/ui';

export const Page = ({ children, footer }: { children: ReactNode; footer: ReactNode }) => (
  <div className="flex h-dvh flex-col bg-app font-app leading-[1.35] text-ink scheme-dark [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-main">
    <main className="mx-auto flex min-h-0 w-full max-w-[30rem] flex-1 flex-col gap-[1.375rem] overflow-y-auto px-4 py-6">{children}</main>
    <footer className="mx-auto flex w-full max-w-[30rem] flex-col gap-2.5 px-4 pt-2.5 pb-5">{footer}</footer>
  </div>
);

const GoogleIcon = () => (
  <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
    <path d="M19 6.5A9 9 0 1 0 21 12h-8.5" />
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
    <Page footer={<>
      {error && <p role="alert" className="text-[0.9375rem] font-semibold text-danger">{error}</p>}
      <Button look="main" className="flex items-center justify-center gap-3" onClick={signIn}><GoogleIcon /> Continue with Google</Button>
      <p className="text-center text-sm text-dim">This app is private. The owner adds people to the guest list.</p>
    </>}>
      <h1 className="mt-auto"><img src={logo} alt="FitApp" className="w-62.5" /></h1>
      <p className="text-[1.375rem] leading-[1.3] font-semibold">Log your training afterwards, and see your progress.</p>
    </Page>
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
