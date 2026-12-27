import type { AppData } from '../app/types';

/** Everything one person saved, in the new format. Weights are kg. */
export const backupOf = ({ profile, workouts, plans, exercises, weights, goals }: AppData, exportedAt: string) => ({
  app: 'FitApp', version: 2, exportedAt,
  counts: { workouts: workouts.length, plans: plans.length, exercises: exercises.length, weights: weights.length, goals: goals.length },
  profile, workouts, plans, exercises, weights, goals,
});

export function downloadOwnBackup(data: AppData, today: string) {
  const text = JSON.stringify(backupOf(data, new Date().toISOString()), null, 2);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `fitapp-backup-${today}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
