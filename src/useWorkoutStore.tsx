import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Exercise, WorkoutSession, WorkoutTemplate, WorkoutSet, SetType, RunType } from './types';
import { subDays } from 'date-fns';
import { User } from 'firebase/auth';
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, getDoc } from 'firebase/firestore';
import { db } from './firebase';

const INITIAL_EXERCISES: Exercise[] = [
  { id: '1', name: 'Bench Press', muscleGroup: 'Chest', isPinned: true },
  { id: '2', name: 'Squat', muscleGroup: 'Legs', isPinned: true },
  { id: '3', name: 'Deadlift', muscleGroup: 'Back', isPinned: true },
  { id: '4', name: 'Overhead Press', muscleGroup: 'Shoulders' },
  { id: '5', name: 'Pull-ups', muscleGroup: 'Back' },
  { id: '6', name: 'Barbell Row', muscleGroup: 'Back' },
  { id: '7', name: 'Running', muscleGroup: 'Cardio' },
];

type WorkoutStore = ReturnType<typeof useWorkoutStoreInternal>;

const WorkoutContext = createContext<WorkoutStore | null>(null);

export function WorkoutProvider({ children, user }: { children: React.ReactNode, user: User }) {
  const store = useWorkoutStoreInternal(user);
  return <WorkoutContext.Provider value={store}>{children}</WorkoutContext.Provider>;
}

export function useWorkoutStore() {
  const context = useContext(WorkoutContext);
  if (!context) {
    throw new Error('useWorkoutStore must be used within a WorkoutProvider');
  }
  return context;
}

function useWorkoutStoreInternal(user: User) {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [bodyWeight, setBodyWeight] = useState<number>(75);
  const [isReady, setIsReady] = useState(false);

  // Sync with Firestore
  useEffect(() => {
    if (!user) return;

    // Ensure user profile exists
    const userRef = doc(db, 'users', user.uid);
    getDoc(userRef).then((docSnap) => {
      if (!docSnap.exists()) {
        setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          createdAt: new Date().toISOString(),
          bodyWeight: 75
        });
      } else {
        const data = docSnap.data();
        if (data.bodyWeight) setBodyWeight(data.bodyWeight);
      }
      
      // Seed initial exercises for new users
      if (!docSnap.exists()) {
        INITIAL_EXERCISES.forEach(ex => {
          setDoc(doc(db, `users/${user.uid}/exercises`, ex.id), {
            ...ex,
            userId: user.uid
          });
        });
      }
    });

    const unsubscribeExercises = onSnapshot(collection(db, `users/${user.uid}/exercises`), (snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Exercise);
      setExercises(data);
    });

    const unsubscribeTemplates = onSnapshot(collection(db, `users/${user.uid}/templates`), (snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as WorkoutTemplate);
      setTemplates(data);
    });

    const unsubscribeSessions = onSnapshot(collection(db, `users/${user.uid}/sessions`), (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const d = doc.data();
        return {
          ...d,
          sets: typeof d.sets === 'string' ? JSON.parse(d.sets) : d.sets
        } as WorkoutSession;
      });
      setSessions(data.sort((a, b) => b.timestamp - a.timestamp));
    });

    // Load active session from local storage (keep active session local to prevent cross-device conflicts during workout)
    const savedActive = localStorage.getItem(`protracker_active_${user.uid}`);
    if (savedActive) {
      setActiveSession(JSON.parse(savedActive));
    }

    // Wait a brief moment for initial data to load
    setTimeout(() => setIsReady(true), 500);

    return () => {
      unsubscribeExercises();
      unsubscribeTemplates();
      unsubscribeSessions();
    };
  }, [user]);

  useEffect(() => {
    if (activeSession) {
      localStorage.setItem(`protracker_active_${user.uid}`, JSON.stringify(activeSession));
    } else {
      localStorage.removeItem(`protracker_active_${user.uid}`);
    }
  }, [activeSession, user.uid]);

  // --- Actions ---

  const startSession = (name: string, sleepHours: number, readiness: number, prePainLevel: number, templateId?: string, timestamp?: number) => {
    const newSession: WorkoutSession = {
      id: uuidv4(),
      name,
      templateId,
      timestamp: timestamp || Date.now(),
      sleepHours,
      readiness,
      prePainLevel,
      sets: [],
    };
    setActiveSession(newSession);
  };

  const endSession = async (postPainLevel: number, subjectiveFatigue: number) => {
    if (!activeSession) return;
    
    const completedSession: WorkoutSession = {
      ...activeSession,
      endTime: Date.now(),
      postPainLevel,
      subjectiveFatigue,
    };
    
    // Save to Firestore
    await setDoc(doc(db, `users/${user.uid}/sessions`, completedSession.id), {
      ...completedSession,
      sets: JSON.stringify(completedSession.sets),
      userId: user.uid
    });
    
    setActiveSession(null);
  };

  const deleteSession = async (sessionId: string) => {
    await deleteDoc(doc(db, `users/${user.uid}/sessions`, sessionId));
  };

  const addSets = (newSets: WorkoutSet[]) => {
    if (!activeSession) return;
    setActiveSession((prev) => {
      if (!prev) return prev;
      return { ...prev, sets: [...prev.sets, ...newSets] };
    });
  };

  const removeSet = (setId: string) => {
    if (!activeSession) return;
    setActiveSession((prev) => {
      if (!prev) return prev;
      return { ...prev, sets: prev.sets.filter(s => s.id !== setId) };
    });
  };

  const getPreviousSets = useCallback((exerciseId: string): WorkoutSet[] => {
    if (activeSession) {
      const currentSets = activeSession.sets.filter(s => s.exerciseId === exerciseId);
      if (currentSets.length > 0) return currentSets;
    }
    
    for (let i = 0; i < sessions.length; i++) {
      const sessionSets = sessions[i].sets.filter(s => s.exerciseId === exerciseId);
      if (sessionSets.length > 0) return sessionSets;
    }
    return [];
  }, [activeSession, sessions]);

  const togglePinExercise = async (exerciseId: string) => {
    const ex = exercises.find(e => e.id === exerciseId);
    if (ex) {
      await setDoc(doc(db, `users/${user.uid}/exercises`, exerciseId), {
        ...ex,
        isPinned: !ex.isPinned,
        userId: user.uid
      });
    }
  };

  const addExercise = async (exercise: Omit<Exercise, 'id'>) => {
    const id = uuidv4();
    await setDoc(doc(db, `users/${user.uid}/exercises`, id), {
      ...exercise,
      id,
      userId: user.uid
    });
  };

  const updateExercise = async (id: string, data: Partial<Exercise>) => {
    const ex = exercises.find(e => e.id === id);
    if (ex) {
      await setDoc(doc(db, `users/${user.uid}/exercises`, id), {
        ...ex,
        ...data,
        userId: user.uid
      });
    }
  };

  const deleteExercise = async (id: string) => {
    await deleteDoc(doc(db, `users/${user.uid}/exercises`, id));
  };

  const addTemplate = async (template: Omit<WorkoutTemplate, 'id'>) => {
    const id = uuidv4();
    await setDoc(doc(db, `users/${user.uid}/templates`, id), {
      ...template,
      id,
      userId: user.uid
    });
  };

  const removeTemplate = async (templateId: string) => {
    await deleteDoc(doc(db, `users/${user.uid}/templates`, templateId));
  };

  const updateBodyWeight = async (weight: number) => {
    setBodyWeight(weight);
    await setDoc(doc(db, 'users', user.uid), { bodyWeight: weight }, { merge: true });
  };

  return {
    isReady,
    exercises,
    templates,
    sessions,
    activeSession,
    bodyWeight,
    startSession,
    endSession,
    deleteSession,
    addSets,
    removeSet,
    getPreviousSets,
    togglePinExercise,
    addExercise,
    updateExercise,
    deleteExercise,
    addTemplate,
    removeTemplate,
    updateBodyWeight,
  };
}
