import { collection, deleteDoc, doc, Firestore, getDocFromServer, getDocsFromServer, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { Draft } from './draft';
import type { ImportData } from './importBackup';
import { byNewest, Profile, Workout } from './workout';

/*
 * New-format storage.
 * The database is passed in, so tests run against a local practice database.
 */

const workoutDoc = (db: Firestore, uid: string, id: string) => doc(db, 'users', uid, 'workouts', id);

/** Creates or replaces. The same id always means the same workout, so a second save makes no copy. */
export const saveWorkout = (db: Firestore, uid: string, workout: Workout) =>
  setDoc(workoutDoc(db, uid, workout.id), workout);

export const deleteWorkout = (db: Firestore, uid: string, id: string) => deleteDoc(workoutDoc(db, uid, id));

export const watchWorkouts = (
  db: Firestore, uid: string, onChange: (workouts: Workout[]) => void, onError: (error: Error) => void,
) => onSnapshot(
  collection(db, 'users', uid, 'workouts'),
  snapshot => {
    // Without a connection the first answer is empty. That doesn't mean there are no workouts.
    if (snapshot.empty && snapshot.metadata.fromCache) return;
    onChange(snapshot.docs.map(d => d.data() as Workout).sort(byNewest));
  },
  onError,
);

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
      await batch.commit();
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

// An unfinished workout stays on this device, through tab switches and reloads, until it is saved.
const draftKey = (uid: string) => `fitapp_draft_v1_${uid}`;

/** False when the browser refuses to store it, for example in a private window. */
export function keepDraft(uid: string, draft: Draft): boolean {
  try {
    localStorage.setItem(draftKey(uid), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadDraft(uid: string): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(uid)) ?? 'null');
    return draft && typeof draft.id === 'string' && Array.isArray(draft.exercises) ? draft : null;
  } catch {
    return null;
  }
}

export function clearDraft(uid: string) {
  try {
    localStorage.removeItem(draftKey(uid));
  } catch {
    // Nothing could be stored, so there is nothing to remove.
  }
}
