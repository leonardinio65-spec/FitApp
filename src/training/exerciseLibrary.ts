import { MuscleGroup } from '../types';

export const MUSCLES = [
  'Chest', 'Lats', 'Upper back', 'Traps', 'Lower back',
  'Front delts', 'Side delts', 'Rear delts',
  'Biceps', 'Triceps', 'Forearms',
  'Abs', 'Obliques',
  'Glutes', 'Quads', 'Hamstrings', 'Adductors', 'Calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

/**
 * How the number the user types in is to be read:
 * - total:    full weight moved, bar included
 * - per-hand: weight of one dumbbell or kettlebell
 * - machine:  number on the stack or plates loaded, only comparable on the same machine
 * - added:    extra weight on top of body weight, 0 for none
 * - assisted: help from a band or machine, so less is harder
 * - time:     seconds held, with optional added weight
 * - run:      distance and time
 */
export type LoadType = 'total' | 'per-hand' | 'machine' | 'added' | 'assisted' | 'time' | 'run';

export interface LibraryExercise {
  id: string;
  name: string;
  group: MuscleGroup;
  load: LoadType;
  /** Each work set counts as 1 set for these muscles. */
  main: Muscle[];
  /** Each work set counts as half a set for these muscles. */
  helpers: Muscle[];
  /** Other names people use. Matching ignores case, spaces, hyphens and plurals. */
  aliases: string[];
}

const ex = (
  id: string, name: string, group: MuscleGroup, load: LoadType,
  main: Muscle[], helpers: Muscle[] = [], aliases: string[] = [],
): LibraryExercise => ({ id, name, group, load, main, helpers, aliases });

export const EXERCISE_LIBRARY: LibraryExercise[] = [
  // Chest
  ex('bench-press', 'Bench Press', 'Chest', 'total', ['Chest'], ['Front delts', 'Triceps'], ['Barbell Bench Press', 'Flat Bench Press']),
  ex('incline-bench-press', 'Incline Bench Press', 'Chest', 'total', ['Chest'], ['Front delts', 'Triceps'], ['Incline Barbell Press']),
  ex('dumbbell-bench-press', 'Dumbbell Bench Press', 'Chest', 'per-hand', ['Chest'], ['Front delts', 'Triceps'], ['DB Bench Press', 'Flat Dumbbell Press']),
  ex('incline-dumbbell-press', 'Incline Dumbbell Press', 'Chest', 'per-hand', ['Chest'], ['Front delts', 'Triceps'], ['Incline DB Press', 'Incline Dumbbell Bench Press']),
  ex('machine-chest-press', 'Machine Chest Press', 'Chest', 'machine', ['Chest'], ['Front delts', 'Triceps']),
  ex('cable-fly', 'Cable Fly', 'Chest', 'machine', ['Chest'], ['Front delts'], ['Cable Crossover']),
  ex('pec-deck', 'Pec Deck', 'Chest', 'machine', ['Chest'], ['Front delts'], ['Butterfly', 'Machine Fly']),
  ex('dip', 'Dip', 'Chest', 'added', ['Chest', 'Triceps'], ['Front delts'], ['Dips', 'Weighted Dip', 'Parallel Bar Dip']),
  ex('push-up', 'Push-up', 'Chest', 'added', ['Chest'], ['Front delts', 'Triceps', 'Abs'], ['Press-up', 'Weighted Push-up']),

  // Back
  ex('pull-up', 'Pull-up', 'Back', 'added', ['Lats'], ['Upper back', 'Biceps', 'Forearms'], ['Weighted Pull-up']),
  ex('chin-up', 'Chin-up', 'Back', 'added', ['Lats', 'Biceps'], ['Upper back', 'Forearms'], ['Weighted Chin-up']),
  ex('assisted-pull-up', 'Assisted Pull-up', 'Back', 'assisted', ['Lats'], ['Upper back', 'Biceps', 'Forearms'], ['Band Pull-up', 'Banded Pull-up']),
  ex('lat-pulldown', 'Lat Pulldown', 'Back', 'machine', ['Lats'], ['Upper back', 'Biceps'], ['Pulldown', 'Lat Pull']),
  ex('barbell-row', 'Barbell Row', 'Back', 'total', ['Upper back', 'Lats'], ['Biceps', 'Rear delts', 'Lower back'], ['Bent Over Row', 'BB Row']),
  ex('dumbbell-row', 'Dumbbell Row', 'Back', 'per-hand', ['Lats', 'Upper back'], ['Biceps', 'Rear delts'], ['One Arm Dumbbell Row', 'Single Arm Row', 'DB Row']),
  ex('seated-cable-row', 'Seated Cable Row', 'Back', 'machine', ['Upper back', 'Lats'], ['Biceps', 'Rear delts'], ['Cable Row', 'Seated Row']),
  ex('machine-row', 'Machine Row', 'Back', 'machine', ['Upper back', 'Lats'], ['Biceps', 'Rear delts']),
  ex('t-bar-row', 'T-Bar Row', 'Back', 'machine', ['Upper back', 'Lats'], ['Biceps', 'Rear delts', 'Lower back']),
  ex('straight-arm-pulldown', 'Straight-Arm Pulldown', 'Back', 'machine', ['Lats'], ['Triceps'], ['Cable Pullover']),
  ex('deadlift', 'Deadlift', 'Back', 'total', ['Glutes', 'Hamstrings', 'Lower back'], ['Quads', 'Traps', 'Forearms'], ['Conventional Deadlift']),
  ex('back-extension', 'Back Extension', 'Back', 'added', ['Lower back'], ['Glutes', 'Hamstrings'], ['Hyperextension']),
  ex('shrug', 'Barbell Shrug', 'Back', 'total', ['Traps'], ['Forearms']),
  ex('dumbbell-shrug', 'Dumbbell Shrug', 'Back', 'per-hand', ['Traps'], ['Forearms']),

  // Legs
  ex('squat', 'Squat', 'Legs', 'total', ['Quads', 'Glutes'], ['Adductors', 'Lower back'], ['Back Squat', 'Barbell Squat']),
  ex('front-squat', 'Front Squat', 'Legs', 'total', ['Quads'], ['Glutes', 'Adductors', 'Upper back']),
  ex('goblet-squat', 'Goblet Squat', 'Legs', 'total', ['Quads', 'Glutes'], ['Adductors', 'Abs']),
  ex('hack-squat', 'Hack Squat', 'Legs', 'machine', ['Quads'], ['Glutes', 'Adductors']),
  ex('leg-press', 'Leg Press', 'Legs', 'machine', ['Quads', 'Glutes'], ['Adductors']),
  ex('bulgarian-split-squat', 'Bulgarian Split Squat', 'Legs', 'per-hand', ['Quads', 'Glutes'], ['Adductors']),
  ex('lunge', 'Lunge', 'Legs', 'per-hand', ['Quads', 'Glutes'], ['Adductors', 'Hamstrings'], ['Walking Lunge', 'Dumbbell Lunge']),
  ex('step-up', 'Step-up', 'Legs', 'per-hand', ['Quads', 'Glutes'], ['Adductors']),
  ex('romanian-deadlift', 'Romanian Deadlift', 'Legs', 'total', ['Hamstrings', 'Glutes'], ['Lower back', 'Forearms'], ['RDL', 'Barbell RDL']),
  ex('dumbbell-romanian-deadlift', 'Dumbbell Romanian Deadlift', 'Legs', 'per-hand', ['Hamstrings', 'Glutes'], ['Lower back', 'Forearms'], ['Dumbbell RDL', 'DB RDL']),
  ex('sumo-deadlift', 'Sumo Deadlift', 'Legs', 'total', ['Glutes', 'Quads'], ['Hamstrings', 'Adductors', 'Lower back', 'Traps', 'Forearms']),
  ex('hip-thrust', 'Hip Thrust', 'Legs', 'total', ['Glutes'], ['Hamstrings'], ['Barbell Hip Thrust']),
  ex('leg-extension', 'Leg Extension', 'Legs', 'machine', ['Quads']),
  ex('leg-curl', 'Leg Curl', 'Legs', 'machine', ['Hamstrings'], ['Calves'], ['Hamstring Curl']),
  ex('hip-adduction', 'Hip Adduction', 'Legs', 'machine', ['Adductors'], [], ['Adductor Machine']),
  ex('hip-abduction', 'Hip Abduction', 'Legs', 'machine', ['Glutes'], [], ['Abductor Machine']),
  ex('standing-calf-raise', 'Standing Calf Raise', 'Legs', 'machine', ['Calves']),
  ex('seated-calf-raise', 'Seated Calf Raise', 'Legs', 'machine', ['Calves']),

  // Shoulders
  ex('overhead-press', 'Overhead Press', 'Shoulders', 'total', ['Front delts'], ['Side delts', 'Triceps'], ['OHP', 'Military Press', 'Barbell Shoulder Press']),
  ex('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 'Shoulders', 'per-hand', ['Front delts'], ['Side delts', 'Triceps'], ['DB Shoulder Press']),
  ex('machine-shoulder-press', 'Machine Shoulder Press', 'Shoulders', 'machine', ['Front delts'], ['Side delts', 'Triceps']),
  ex('lateral-raise', 'Lateral Raise', 'Shoulders', 'per-hand', ['Side delts'], ['Traps'], ['Side Raise', 'Side Lateral Raise', 'Dumbbell Lateral Raise']),
  ex('cable-lateral-raise', 'Cable Lateral Raise', 'Shoulders', 'machine', ['Side delts'], ['Traps']),
  ex('rear-delt-fly', 'Rear Delt Fly', 'Shoulders', 'per-hand', ['Rear delts'], ['Upper back'], ['Reverse Fly', 'Rear Delt Raise']),
  ex('reverse-pec-deck', 'Reverse Pec Deck', 'Shoulders', 'machine', ['Rear delts'], ['Upper back'], ['Reverse Butterfly']),
  ex('face-pull', 'Face Pull', 'Shoulders', 'machine', ['Rear delts'], ['Upper back', 'Traps']),
  ex('upright-row', 'Upright Row', 'Shoulders', 'total', ['Side delts', 'Traps'], ['Biceps']),

  // Arms
  ex('barbell-curl', 'Barbell Curl', 'Arms', 'total', ['Biceps'], ['Forearms']),
  ex('dumbbell-curl', 'Dumbbell Curl', 'Arms', 'per-hand', ['Biceps'], ['Forearms'], ['DB Curl']),
  ex('hammer-curl', 'Hammer Curl', 'Arms', 'per-hand', ['Biceps', 'Forearms']),
  ex('preacher-curl', 'Preacher Curl', 'Arms', 'total', ['Biceps'], ['Forearms']),
  ex('cable-curl', 'Cable Curl', 'Arms', 'machine', ['Biceps'], ['Forearms']),
  ex('triceps-pushdown', 'Triceps Pushdown', 'Arms', 'machine', ['Triceps'], [], ['Tricep Pushdown', 'Rope Pushdown', 'Cable Pushdown']),
  ex('overhead-triceps-extension', 'Overhead Triceps Extension', 'Arms', 'machine', ['Triceps'], [], ['Overhead Tricep Extension']),
  ex('skull-crusher', 'Skull Crusher', 'Arms', 'total', ['Triceps'], [], ['Lying Triceps Extension']),
  ex('close-grip-bench-press', 'Close-Grip Bench Press', 'Arms', 'total', ['Triceps'], ['Chest', 'Front delts']),
  ex('wrist-curl', 'Wrist Curl', 'Arms', 'total', ['Forearms']),

  // Core
  ex('plank', 'Plank', 'Core', 'time', ['Abs'], ['Obliques']),
  ex('side-plank', 'Side Plank', 'Core', 'time', ['Obliques'], ['Abs']),
  ex('dead-hang', 'Dead Hang', 'Core', 'time', ['Forearms'], ['Lats']),
  ex('crunch', 'Crunch', 'Core', 'added', ['Abs'], [], ['Crunches']),
  ex('cable-crunch', 'Cable Crunch', 'Core', 'machine', ['Abs'], ['Obliques']),
  ex('hanging-leg-raise', 'Hanging Leg Raise', 'Core', 'added', ['Abs'], ['Obliques', 'Forearms'], ['Leg Raise']),
  ex('ab-wheel', 'Ab Wheel Rollout', 'Core', 'added', ['Abs'], ['Obliques', 'Lats'], ['Ab Wheel', 'Ab Rollout']),
  ex('russian-twist', 'Russian Twist', 'Core', 'added', ['Obliques'], ['Abs']),

  // Cardio. Run type (easy, long, interval, tempo) belongs to the run, not the exercise.
  ex('running', 'Running', 'Cardio', 'run', [], [], ['Run', 'Jogging', 'Treadmill']),
];

const BY_ID = new Map(EXERCISE_LIBRARY.map(e => [e.id, e]));

export const getLibraryExercise = (id: string) => BY_ID.get(id);

export const normaliseName = (name: string) =>
  name.toLowerCase().split(/[\s\-_/().,]+/).filter(Boolean)
    .map(word => (word.length > 3 && !word.endsWith('ss') ? word.replace(/s$/, '') : word))
    .join('')
    // "Pull-ups" splits into "pull" + "ups", and the short "ups" keeps its s above.
    .replace(/ups$/, 'up');

const BY_NAME = new Map(
  EXERCISE_LIBRARY.flatMap(e => [e.name, ...e.aliases].map(n => [normaliseName(n), e] as const)),
);

/** Exact name or alias only. A near match returns undefined, so history is never merged on a guess. */
export const findLibraryExercise = (name: string) => BY_NAME.get(normaliseName(name));
