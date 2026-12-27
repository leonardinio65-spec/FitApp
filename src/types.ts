export type MuscleGroup = 'Chest' | 'Back' | 'Legs' | 'Shoulders' | 'Arms' | 'Core' | 'Cardio';

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  notes?: string;
  isPinned?: boolean;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exerciseIds: string[];
}

export type SetType = 'Warm-up' | 'Work' | 'Failure';
export type RunType = 'Interval' | 'Recovery' | 'Zone 2' | 'Fast Run';

export interface WorkoutSet {
  id: string;
  exerciseId: string;
  type: 'strength' | 'cardio';
  
  // Strength
  weight?: number;
  reps?: number;
  rpe?: number; // 1-10
  setType?: SetType;
  estimated1RM?: number; // Calculated: Weight * (1 + Reps/30)
  volume?: number; // Calculated: Weight * Reps

  // Cardio
  distance?: number; // km
  time?: number; // minutes
  pace?: number; // min/km
  calories?: number;
  elevation?: number; // meters
  runType?: RunType;
}

export interface WorkoutSession {
  id: string;
  templateId?: string;
  name: string;
  timestamp: number; // Unix timestamp
  endTime?: number;
  
  // Pre-workout metrics
  sleepHours: number;
  readiness: number; // 1-10
  prePainLevel: number; // 0-10
  
  // Post-workout metrics
  postPainLevel?: number; // 0-10
  subjectiveFatigue?: number; // 1-10
  
  sets: WorkoutSet[];
}
