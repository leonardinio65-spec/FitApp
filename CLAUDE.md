# FitApp

Workout tracker for the owner and a few friends. React 19, TypeScript, Vite, Tailwind, Firebase (Google sign-in, Firestore).
The full feature plan, with formulas and sources: https://claude.ai/artifact/CiLc5JWAgWe53uLFMKchSv

## Working with the owner
- The owner is a beginner at coding. Explain simply and say how to try each change.
- Ask before merging. Settle the look of a main screen before building it.

## Safety
- `firebase-applet-config.json` still points to the OLD database, which holds real training data and is shared with the old live app. Don't write to it or test against it. Remove this line once the new Firebase project is connected.
- Leave the old app, its repository and its Vercel project alone.
- This repository is public. Never commit backups, email addresses or private keys.
- Old data is copied into the new format with `src/training/convertOldData.ts`. Never delete or change the originals.

## Decisions
- Most workouts are logged after training, so logging is one editable list with a date, saved once. Start from zero, a plan, or the last training.
- Sets have weight, reps, RPE and type. After the workout: duration and overall hardness (0 to 10). No sleep, readiness or pain questions.
- Exercises come from `src/training/exerciseLibrary.ts`. A custom exercise needs a load type and main muscles.
- Formulas live in `src/training/calculations.ts` with hand-calculated tests. Estimates are labelled as estimates; show nothing rather than an unreliable number.
- Warm-ups never count towards volume, records or weekly sets. Helper muscles count as half a set.
- Bodyweight exercises show reps and added weight separately. Assisted reps don't count towards pull-up goals.
- Compare running pace only within the same run type.
- Weeks run Monday to Sunday. Dates are calendar days, not timestamps.

## Known bugs in the current screens
- `firestore.rules` rejects `bodyWeight`, so new profiles fail to save and starter exercises are rewritten at every load.
- `WorkoutSession.tsx` refills the form with sets already logged (duplicates), skips rows without a weight, and loses unlogged rows on a tab switch.

## Checks
`npm run lint`, `npm test`, `npm run build`
