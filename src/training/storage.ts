import { collection, deleteDoc, doc, Firestore, onSnapshot, setDoc } from 'firebase/firestore';
import { Draft } from './draft';
import { byNewest, Workout } from './workout';

/*
 * New-format storage. No screen uses it yet: the app is still connected to the old database.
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
  snapshot => onChange(snapshot.docs.map(d => d.data() as Workout).sort(byNewest)),
  onError,
);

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
