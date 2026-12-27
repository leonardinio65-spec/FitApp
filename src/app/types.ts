import { WeightDay } from '../training/bodyWeight';
import type { ImportData } from '../training/importBackup';
import { CustomExercise, Goal, Plan, Profile, Workout } from '../training/workout';

export interface AppData {
  /** Newest first. */
  workouts: Workout[];
  plans: Plan[];
  exercises: CustomExercise[];
  /** Oldest first. */
  weights: WeightDay[];
  /** Oldest first. */
  goals: Goal[];
  profile: Profile;
}

/** Each one resolves when the server has confirmed the change. */
export interface AppActions {
  saveWorkout: (workout: Workout) => Promise<unknown>;
  deleteWorkout: (id: string) => Promise<unknown>;
  savePlan: (plan: Plan) => Promise<unknown>;
  deletePlan: (id: string) => Promise<unknown>;
  saveExercise: (exercise: CustomExercise) => Promise<unknown>;
  /** `from` is the day it was saved under before, when an entry moves to another day. */
  saveWeight: (weight: WeightDay, from?: string) => Promise<unknown>;
  deleteWeight: (day: string) => Promise<unknown>;
  saveGoal: (goal: Goal) => Promise<unknown>;
  deleteGoal: (id: string) => Promise<unknown>;
  /** Adds what isn't there yet. Already saved workouts never change. */
  importData: (data: ImportData, onProgress: (savedWorkouts: number) => void) => Promise<{ added: number; alreadyThere: number; missing: number }>;
  updateProfile: (change: Partial<Profile>) => Promise<unknown>;
}

export interface AccountActions {
  email: string;
  logOut: () => void;
  /** Asks for the sign-in again first. False when that was cancelled, and then nothing is deleted. */
  deleteAccount: () => Promise<boolean>;
}

export const NOT_SAVED = 'Not saved. Check your connection and try again.';
