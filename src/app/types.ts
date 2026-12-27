import { CustomExercise, Plan, Profile, Workout } from '../training/workout';

export interface AppData {
  /** Newest first. */
  workouts: Workout[];
  plans: Plan[];
  exercises: CustomExercise[];
  profile: Profile;
}

/** Each one resolves when the server has confirmed the change. */
export interface AppActions {
  saveWorkout: (workout: Workout) => Promise<unknown>;
  deleteWorkout: (id: string) => Promise<unknown>;
  savePlan: (plan: Plan) => Promise<unknown>;
  deletePlan: (id: string) => Promise<unknown>;
  saveExercise: (exercise: CustomExercise) => Promise<unknown>;
  updateProfile: (change: Partial<Profile>) => Promise<unknown>;
}

export const NOT_SAVED = 'Not saved. Check your connection and try again.';
