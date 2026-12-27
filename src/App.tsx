import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { GuestScreen, LoadFailedScreen, LoadingScreen, SignInScreen } from './account/AccountScreens';
import { auth, db, logOut, signInWithGoogle } from './firebase';
import { LogScreen } from './log/LogScreen';
import { isGuest, loadProfile, saveWorkout, watchWorkouts } from './training/storage';
import { Profile, Workout } from './training/workout';

export default function App() {
  const [user, setUser] = useState<User | null>();
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return <LoadingScreen />;
  if (!user) return <SignInScreen onSignIn={signInWithGoogle} />;
  // The key starts everything fresh when someone else signs in on the same device.
  return <Account key={user.uid} user={user} />;
}

/** Longer than this without an answer means there is no usable connection. */
const LOAD_TIMEOUT_MS = 15_000;

function Account({ user }: { user: User }) {
  const [guest, setGuest] = useState<boolean>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [profile, setProfile] = useState<Profile>();
  const [workouts, setWorkouts] = useState<Workout[]>();

  const checkGuest = useCallback(async () => {
    const answer = await isGuest(db, user.email ?? '');
    setGuest(answer);
    return answer;
  }, [user]);

  const fail = useCallback((error: Error) => {
    console.error('Data not loaded', error);
    setFailed(true);
  }, []);

  useEffect(() => {
    checkGuest().catch(fail);
  }, [checkGuest, fail, attempt]);

  useEffect(() => {
    if (!guest) return;
    loadProfile(db, user.uid, user.displayName).then(setProfile, fail);
    return watchWorkouts(db, user.uid, setWorkouts, fail);
  }, [guest, user, fail, attempt]);

  const ready = guest === false || (!!profile && !!workouts);
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => fail(new Error('timeout')), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready, failed, fail, attempt]);

  if (guest === false) return <GuestScreen email={user.email ?? ''} onCheck={checkGuest} onLogOut={logOut} />;
  // Once everything is loaded, a lost connection must not take the workout being typed off the screen.
  if (profile && workouts) {
    return (
      <LogScreen uid={user.uid} workouts={workouts} plans={[]} showRpe={profile.showRpe} hiddenExercises={profile.hiddenExercises}
        onSave={workout => saveWorkout(db, user.uid, workout)} onLogOut={logOut} />
    );
  }
  if (failed) return <LoadFailedScreen onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} onLogOut={logOut} />;
  return <LoadingScreen />;
}
