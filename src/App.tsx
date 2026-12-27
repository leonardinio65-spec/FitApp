/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { WorkoutSessionView } from './components/WorkoutSession';
import { History } from './components/History';
import { ExercisesView } from './components/Exercises';
import { useWorkoutStore, WorkoutProvider } from './useWorkoutStore';
import { auth, signInWithGoogle } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Dumbbell } from 'lucide-react';

function AppContent() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const store = useWorkoutStore();

  if (!store.isReady) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Dumbbell className="w-12 h-12 text-[#39FF14]" />
          <p className="text-white font-mono">Loading your gains...</p>
        </div>
      </div>
    );
  }

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {activeTab === 'dashboard' && <Dashboard sessions={store.sessions} exercises={store.exercises} />}
      {activeTab === 'workout' && <WorkoutSessionView />}
      {activeTab === 'history' && <History sessions={store.sessions} exercises={store.exercises} />}
      {activeTab === 'exercises' && <ExercisesView />}
    </Layout>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      setAuthError(null);
      await signInWithGoogle();
    } catch (err: any) {
      console.error("Login failed:", err);
      if (err.code === 'auth/popup-closed-by-user') {
        setAuthError("Sign-in popup was closed before completing.");
      } else if (err.code === 'auth/popup-blocked') {
        setAuthError("Sign-in popup was blocked by your browser. Please allow popups for this site.");
      } else if (err.code === 'auth/unauthorized-domain') {
        setAuthError("This domain is not authorized for Firebase Auth. Please check your Firebase Console settings.");
      } else {
        setAuthError(err.message || "An error occurred during sign in. Please try again.");
      }
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Dumbbell className="w-12 h-12 text-[#39FF14]" />
          <p className="text-white font-mono">Warming up...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8 text-center">
          <div className="flex justify-center">
            <div className="bg-[#39FF14]/20 p-4 rounded-full">
              <Dumbbell className="w-16 h-16 text-[#39FF14]" />
            </div>
          </div>
          <div>
            <h1 className="text-4xl font-bold text-white tracking-tight">ProTracker</h1>
            <p className="text-gray-400 mt-2">Your data, synced securely to the cloud.</p>
          </div>
          
          {authError && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-xl text-sm text-left">
              <p className="font-bold mb-1">Login Error</p>
              <p>{authError}</p>
            </div>
          )}

          <button
            onClick={handleLogin}
            className="w-full bg-white text-black font-bold py-4 rounded-xl hover:bg-gray-200 transition-colors flex items-center justify-center gap-3"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <WorkoutProvider user={user}>
      <AppContent />
    </WorkoutProvider>
  );
}

