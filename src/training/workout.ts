import { MuscleGroup, SetType } from '../types';
import { LoadType, Muscle } from './exerciseLibrary';

export type RunType = 'Easy' | 'Long' | 'Interval' | 'Tempo';

/** One saved set. Which fields are filled depends on the exercise's LoadType. Weights are always kg. */
export interface LoggedSet {
  id: string;
  exerciseId: string;
  setType?: SetType;
  weight?: number;
  reps?: number;
  rpe?: number;
  seconds?: number;
  distanceKm?: number;
  minutes?: number;
  calories?: number;
  elevationM?: number;
  runType?: RunType;
}

export interface Workout {
  id: string;
  name: string;
  /** Calendar day, YYYY-MM-DD. */
  date: string;
  /** Milliseconds. Only used to order workouts on the same day. */
  createdAt: number;
  planId?: string;
  durationMin?: number;
  /** Overall hardness, 0 to 10. */
  hardness?: number;
  /** Up to 500 characters. */
  note?: string;
  /** In the order they were done. */
  sets: LoggedSet[];
  /** Answers from the old app, kept so nothing is lost. Fatigue isn't the same question as hardness, so it isn't reused. */
  old?: { sleepHours?: number; readiness?: number; prePainLevel?: number; postPainLevel?: number; fatigue?: number };
}

export type PlannedSet = Pick<LoggedSet, 'setType' | 'weight' | 'reps' | 'seconds' | 'distanceKm' | 'runType'>;

export interface Plan {
  id: string;
  name: string;
  /** Without planned sets, the last training's numbers are used. */
  items: { exerciseId: string; sets: PlannedSet[] }[];
}

/** The load type and muscles are required, because every formula depends on them. */
export interface CustomExercise {
  id: string;
  name: string;
  group: MuscleGroup;
  load: LoadType;
  main: Muscle[];
  helpers: Muscle[];
  /** Hidden from the picker. The history stays. */
  archived?: boolean;
}

/** users/{uid} itself. A missing target means "no target", which is shown without judging. */
export interface Profile {
  name: string;
  /** Only for showing and typing. Stored weights are always kg. */
  unit: 'kg' | 'lb';
  createdAt: number;
  setupDone: boolean;
  showRpe: boolean;
  /** Work sets per week. */
  muscleTargets?: Partial<Record<Muscle, number>>;
  weeklyKmTarget?: number;
  /** Library exercises the user doesn't want to see in the picker. */
  hiddenExercises?: string[];
}

interface GoalBase {
  id: string;
  createdAt: number;
  startDate: string;
  /** Same unit as target: reps, kg, km or minutes, depending on the type. */
  start: number;
  target: number;
  finishedDate?: string;
}

/** Weekly goals repeat every week, so they have no end date. */
export type Goal = GoalBase & (
  | { type: 'reps'; exerciseId: string; endDate: string }
  | { type: 'weight'; exerciseId: string; reps: number; endDate: string }
  | { type: 'body-weight'; endDate: string }
  | { type: 'run-time'; distanceKm: number; endDate: string }
  | { type: 'weekly-km' }
);

/** Firestore refuses undefined values. */
export const withoutUndefined = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;

/** Newest first. */
export const byNewest = (a: Workout, b: Workout) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;
