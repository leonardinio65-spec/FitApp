import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GuestScreen, LoadFailedScreen, LoadingScreen, SignInScreen } from './account/AccountScreens';
import { MainScreen } from './app/MainScreen';
import { AppActions, AppData } from './app/types';
import { auth, db, logOut, signInWithGoogle } from './firebase';
import {
  deleteGoal, deletePlan, deleteWeight, deleteWorkout, isGuest, loadProfile, saveExercise, saveGoal, savePlan, saveWeight, saveWorkout, updateProfile,
  watchExercises, watchGoals, watchPlans, watchProfile, watchWeights, watchWorkouts,
} from './training/storage';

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
  const { uid } = user;
  const [guest, setGuest] = useState<boolean>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Partial<AppData>>({});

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
    const put = (part: Partial<AppData>) => setData(old => ({ ...old, ...part }));
    loadProfile(db, uid, user.displayName).then(profile => put({ profile }), fail);
    const stops = [
      watchProfile(db, uid, profile => put({ profile }), fail),
      watchWorkouts(db, uid, workouts => put({ workouts }), fail),
      watchPlans(db, uid, plans => put({ plans }), fail),
      watchWeights(db, uid, weights => put({ weights }), fail),
      watchGoals(db, uid, goals => put({ goals }), fail),
      watchExercises(db, uid, exercises => put({ exercises }), fail),
    ];
    return () => stops.forEach(stop => stop());
  }, [guest, uid, user.displayName, fail, attempt]);

  const actions = useMemo((): AppActions => ({
    saveWorkout: workout => saveWorkout(db, uid, workout),
    deleteWorkout: id => deleteWorkout(db, uid, id),
    savePlan: plan => savePlan(db, uid, plan),
    deletePlan: id => deletePlan(db, uid, id),
    saveExercise: exercise => saveExercise(db, uid, exercise),
    saveWeight: (weight, from) => saveWeight(db, uid, weight, from),
    deleteWeight: day => deleteWeight(db, uid, day),
    saveGoal: goal => saveGoal(db, uid, goal),
    deleteGoal: id => deleteGoal(db, uid, id),
    updateProfile: change => updateProfile(db, uid, change),
  }), [uid]);

  const { workouts, plans, exercises, weights, goals, profile } = data;
  const loaded = !!workouts && !!plans && !!exercises && !!weights && !!goals && !!profile;
  const ready = guest === false || loaded;
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => fail(new Error('timeout')), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready, failed, fail, attempt]);

  if (guest === false) return <GuestScreen email={user.email ?? ''} onCheck={checkGuest} onLogOut={logOut} />;
  // Once everything is loaded, a lost connection must not take the workout being typed off the screen.
  if (loaded) return <MainScreen uid={uid} data={{ workouts, plans, exercises, weights, goals, profile }} actions={actions} onLogOut={logOut} />;
  if (failed) return <LoadFailedScreen onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} onLogOut={logOut} />;
  return <LoadingScreen />;
}
