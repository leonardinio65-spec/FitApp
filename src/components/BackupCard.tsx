import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { auth } from '../firebase';
import { createBackup, downloadBackup } from '../training/backup';

export function BackupCard() {
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const handleDownload = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setIsWorking(true);
    setMessage(null);
    try {
      const backup = await createBackup(user.uid);
      downloadBackup(backup);
      const { sessions, exercises, templates } = backup.counts;
      setMessage({
        text: `Backup created: ${sessions} workouts, ${exercises} exercises, ${templates} plans. Check that the number of workouts looks right.`,
        isError: false,
      });
    } catch (err) {
      console.error('Backup failed:', err);
      setMessage({ text: 'No backup was made. Check your internet connection and try again.', isError: true });
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <section className="bg-[#1A1A1A] rounded-2xl p-5 border border-white/5 space-y-3">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Backup</h2>
        <p className="text-xs text-gray-500 mt-1">Save a copy of all your workouts, exercises and plans as a file. Nothing in the app changes.</p>
      </div>
      <button
        onClick={handleDownload}
        disabled={isWorking}
        className="w-full bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
      >
        <Download className="w-4 h-4" /> {isWorking ? 'Creating backup...' : 'Download my data'}
      </button>
      {message && (
        <p role="status" className={`text-sm ${message.isError ? 'text-red-500' : 'text-[#39FF14]'}`}>{message.text}</p>
      )}
    </section>
  );
}
