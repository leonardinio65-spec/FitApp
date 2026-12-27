import { collection, deleteDoc, doc, Firestore, getDocFromServer, getDocsFromServer, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import type { WeightDay } from './bodyWeight';
import { Draft } from './draft';
import { SETUP_STEPS, SetupAnswers } from './setup';
import type { ImportData } from './importBackup';
import { byNewest, CustomExercise, Goal, Plan, Profile, Workout } from './workout';

/*
 * New-format storage.
 * The database is passed in, so tests run against a local practice database.
 */

const workoutDoc = (db: Firestore, uid: string, id: string) => doc(db, 'users', uid, 'workouts', id);

/** Creates or replaces. The same id always means the same workout, so a second save makes no copy. */
export const saveWorkout = (db: Firestore, uid: string, workout: Workout) =>
  setDoc(workoutDoc(db, uid, workout.id), workout);

export const deleteWorkout = (db: Firestore, uid: string, id: string) => deleteDoc(workoutDoc(db, uid, id));

type OnError = (error: Error) => void;

function watchAll<T>(db: Firestore, uid: string, name: string, onChange: (items: T[]) => void, onError: OnError) {
  return onSnapshot(collection(db, 'users', uid, name), snapshot => {
    // Without a connection the first answer is empty. That doesn't mean there is nothing.
    if (snapshot.empty && snapshot.metadata.fromCache) return;
    onChange(snapshot.docs.map(d => d.data() as T));
  }, onError);
}

export const watchWorkouts = (db: Firestore, uid: string, onChange: (workouts: Workout[]) => void, onError: OnError) =>
  watchAll<Workout>(db, uid, 'workouts', list => onChange(list.sort(byNewest)), onError);

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export const watchPlans = (db: Firestore, uid: string, onChange: (plans: Plan[]) => void, onError: OnError) =>
  watchAll<Plan>(db, uid, 'plans', list => onChange(list.sort(byName)), onError);

export const savePlan = (db: Firestore, uid: string, plan: Plan) => setDoc(doc(db, 'users', uid, 'plans', plan.id), plan);
export const deletePlan = (db: Firestore, uid: string, id: string) => deleteDoc(doc(db, 'users', uid, 'plans', id));

export const watchExercises = (db: Firestore, uid: string, onChange: (exercises: CustomExercise[]) => void, onError: OnError) =>
  watchAll<CustomExercise>(db, uid, 'exercises', list => onChange(list.sort(byName)), onError);

export const saveExercise = (db: Firestore, uid: string, exercise: CustomExercise) =>
  setDoc(doc(db, 'users', uid, 'exercises', exercise.id), exercise);

/** The oldest goal comes first. It is the one on the start page. */
export const watchGoals = (db: Firestore, uid: string, onChange: (goals: Goal[]) => void, onError: OnError) =>
  watchAll<Goal>(db, uid, 'goals', list => onChange(list.sort((a, b) => a.createdAt - b.createdAt)), onError);

export const saveGoal = (db: Firestore, uid: string, goal: Goal) => setDoc(doc(db, 'users', uid, 'goals', goal.id), goal);
export const deleteGoal = (db: Firestore, uid: string, id: string) => deleteDoc(doc(db, 'users', uid, 'goals', id));

/** The day is the document's name, so there is only one weight per day. */
export const watchWeights = (db: Firestore, uid: string, onChange: (weights: WeightDay[]) => void, onError: OnError) =>
  onSnapshot(collection(db, 'users', uid, 'weights'), snapshot => {
    if (snapshot.empty && snapshot.metadata.fromCache) return;
    onChange(snapshot.docs.map(d => ({ day: d.id, kg: d.data().kg as number })).sort((a, b) => a.day.localeCompare(b.day)));
  }, onError);

/** When an entry moves to another day, both changes happen together or not at all. */
export function saveWeight(db: Firestore, uid: string, { day, kg }: WeightDay, from?: string) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'weights', day), { kg });
  if (from && from !== day) batch.delete(doc(db, 'users', uid, 'weights', from));
  return batch.commit();
}

export const deleteWeight = (db: Firestore, uid: string, day: string) => deleteDoc(doc(db, 'users', uid, 'weights', day));

export const watchProfile = (db: Firestore, uid: string, onChange: (profile: Profile) => void, onError: OnError) =>
  onSnapshot(doc(db, 'users', uid), d => { if (d.exists()) onChange(d.data() as Profile); }, onError);

/** Changes only the given settings, so two devices don't overwrite each other. */
export const updateProfile = (db: Firestore, uid: string, change: Partial<Profile>) => updateDoc(doc(db, 'users', uid), change);

const SAVE_TIMEOUT_MS = 15_000;

/** Without a connection the database waits instead of failing, so the wait has a limit. */
export async function confirmed(save: () => Promise<unknown>): Promise<void> {
  if (navigator.onLine === false) throw new Error('offline');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([save(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), SAVE_TIMEOUT_MS); })]);
  } finally {
    clearTimeout(timer);
  }
}

/** Whether this address is on the guest list. Asks the server, because the answer can change. */
export const isGuest = async (db: Firestore, email: string) =>
  (await getDocFromServer(doc(db, 'guests', email.toLowerCase()))).exists();

/** Everyone gets their profile at the first sign-in. An existing one is never changed. */
export async function loadProfile(db: Firestore, uid: string, name: string | null): Promise<Profile> {
  const ref = doc(db, 'users', uid);
  const saved = await getDocFromServer(ref);
  if (saved.exists()) return saved.data() as Profile;
  const profile: Profile = {
    name: name?.trim().slice(0, 100) || 'Me', unit: 'kg', createdAt: Date.now(), setupDone: false, showRpe: true,
  };
  await setDoc(ref, profile);
  return profile;
}

const BATCH_SIZE = 50;

/** Deletes everything one person saved. The profile goes last, so a stopped deletion can be finished later. */
export async function deleteAllData(db: Firestore, uid: string) {
  for (const name of ['workouts', 'plans', 'exercises', 'goals', 'weights']) {
    const { docs } = await getDocsFromServer(collection(db, 'users', uid, name));
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const batch = writeBatch(db);
      docs.slice(i, i + BATCH_SIZE).forEach(d => batch.delete(d.ref));
      await confirmed(() => batch.commit());
    }
  }
  await confirmed(() => deleteDoc(doc(db, 'users', uid)));
}

/**
 * Saves imported data. What already exists is left alone, so running it again finishes a stopped import
 * without making copies or overwriting changes made since. Returns the counts found on the server afterwards.
 */
export async function importData(
  db: Firestore, uid: string, data: ImportData, onProgress: (savedWorkouts: number) => void = () => {},
): Promise<{ added: number; alreadyThere: number; missing: number }> {
  const idsOf = async (name: string) =>
    new Set((await getDocsFromServer(collection(db, 'users', uid, name))).docs.map(d => d.id));

  const save = async (name: string, items: { id: string }[], onSaved: (count: number) => void = () => {}) => {
    const existing = await idsOf(name);
    const fresh = items.filter(i => !existing.has(i.id));
    let count = items.length - fresh.length;
    onSaved(count);
    for (let i = 0; i < fresh.length; i += BATCH_SIZE) {
      const part = fresh.slice(i, i + BATCH_SIZE);
      const batch = writeBatch(db);
      part.forEach(item => batch.set(doc(db, 'users', uid, name, item.id), item));
      await confirmed(() => batch.commit());
      onSaved(count += part.length);
    }
    return fresh.length;
  };

  // Exercises first: a stopped import must not leave workouts whose exercises are unknown.
  await save('exercises', data.exercises);
  await save('plans', data.plans);
  const added = await save('workouts', data.workouts, onProgress);

  const saved = await idsOf('workouts');
  return {
    added,
    alreadyThere: data.workouts.length - added,
    missing: data.workouts.filter(w => !saved.has(w.id)).length,
  };
}

/** False when the browser refuses to store it, for example in a private window. */
function keep(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function clear(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing could be stored, so there is nothing to remove.
  }
}

// An unfinished workout stays on this device, through tab switches and reloads, until it is saved.
const draftKey = (uid: string) => `fitapp_draft_v1_${uid}`;

export const keepDraft = (uid: string, draft: Draft): boolean => keep(draftKey(uid), draft);
export const clearDraft = (uid: string) => clear(draftKey(uid));

export function loadDraft(uid: string): Draft | null {
  const draft = load(draftKey(uid)) as Draft | null;
  return draft && typeof draft.id === 'string' && Array.isArray(draft.exercises) ? draft : null;
}

// The answers of the first setup stay here too, so it continues at the same step.
const setupKey = (uid: string) => `fitapp_setup_v2_${uid}`;
export const keepSetup = (uid: string, answers: SetupAnswers) => keep(setupKey(uid), answers);
export const clearSetup = (uid: string) => clear(setupKey(uid));

export function loadSetup(uid: string): SetupAnswers | null {
  const saved = load(setupKey(uid)) as SetupAnswers | null;
  return saved && typeof saved.name === 'string' && typeof saved.weight === 'string' && !!saved.goal && saved.step in SETUP_STEPS ? saved : null;
}
