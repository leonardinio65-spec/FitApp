import { collection, doc, getDocFromServer, getDocsFromServer } from 'firebase/firestore';
import { db } from '../firebase';

export type StoredDoc = Record<string, unknown> & { id: string };

export interface Backup {
  app: 'ProTracker';
  version: 1;
  exportedAt: string;
  counts: { exercises: number; templates: number; sessions: number };
  bodyWeight: number | null;
  exercises: StoredDoc[];
  templates: StoredDoc[];
  sessions: StoredDoc[];
  /** A workout that was started but not finished lives only on this device. */
  unfinishedWorkout: unknown;
}

/** Reads straight from the server: an offline copy could be incomplete without anyone noticing. */
export async function createBackup(uid: string): Promise<Backup> {
  const readAll = async (name: string): Promise<StoredDoc[]> => {
    const snapshot = await getDocsFromServer(collection(db, `users/${uid}/${name}`));
    return snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
  };

  const [profile, exercises, templates, sessions] = await Promise.all([
    getDocFromServer(doc(db, 'users', uid)),
    readAll('exercises'),
    readAll('templates'),
    readAll('sessions'),
  ]);

  let unfinishedWorkout: unknown = null;
  const saved = localStorage.getItem(`protracker_active_${uid}`);
  if (saved) {
    try {
      unfinishedWorkout = JSON.parse(saved);
    } catch {
      unfinishedWorkout = saved;
    }
  }

  return {
    app: 'ProTracker',
    version: 1,
    exportedAt: new Date().toISOString(),
    counts: { exercises: exercises.length, templates: templates.length, sessions: sessions.length },
    bodyWeight: profile.data()?.bodyWeight ?? null,
    exercises,
    templates,
    sessions,
    unfinishedWorkout,
  };
}

export function downloadBackup(backup: Backup) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `protracker-backup-${backup.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
