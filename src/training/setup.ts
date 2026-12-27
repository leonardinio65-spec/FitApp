import { parseBodyWeight, WEIGHT_ERROR } from './bodyWeight';
import { BLANK_GOAL, finishGoal, GoalForm } from './goalForm';
import { Goal, Profile, Workout } from './workout';

export const SETUP_STEPS = ['name', 'weight', 'goal'] as const;

/** What was typed in the first setup. */
export interface SetupAnswers {
  /** Index in SETUP_STEPS. */
  step: number;
  name: string;
  weight: string;
  goal: GoalForm;
}

export const startSetup = (name: string): SetupAnswers => ({ step: 0, name, weight: '', goal: BLANK_GOAL });

/** Someone who already trains with the app isn't asked again. */
export const needsSetup = (profile: Profile, workouts: Workout[]) => !profile.setupDone && workouts.length === 0;

export const nameError = (name: string) => (name.trim() === '' ? 'Enter your name' : name.trim().length > 100 ? 'Use at most 100 characters' : '');

/** What is wrong with the answer of one step, or an empty text. Weight and goal may stay empty. */
export function setupError({ step, name, weight, goal }: SetupAnswers, today: string): string {
  switch (SETUP_STEPS[step]) {
    case 'name': return nameError(name);
    case 'weight': return weight.trim() !== '' && parseBodyWeight(weight) === null ? WEIGHT_ERROR : '';
    case 'goal': return goal.type === '' ? '' : finishGoal(goal, [], today).error ?? '';
  }
}

export const goalOf = (answers: SetupAnswers, today: string): Goal | undefined =>
  (answers.goal.type === '' ? undefined : finishGoal(answers.goal, [], today).goal);
