# FitApp

Workout tracker for the owner and a few friends. React 19, TypeScript, Vite, Tailwind, Firebase (Google sign-in, Firestore).
The full feature plan, with formulas and sources: https://claude.ai/artifact/CiLc5JWAgWe53uLFMKchSv
The developer specification (screens, behaviour, build order, acceptance checks): https://claude.ai/artifact/F6BBNzSjtewvzwTd4wSFEF. If the two disagree, the owner's latest message wins, then the specification.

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

## New version (built beside the old screens, not connected yet)
- `src/training/workout.ts` is the saved format, `draft.ts` the logging logic, `storage.ts` the Firestore access. Screens should call these and keep no rules of their own.
- `src/log/LogScreen.tsx` is the new logging screen (option A, the list you edit). It gets its data as props, so it isn't tied to a database. Try it with made-up data: `npm run preview:screens`.
- Colours of the new screens are named values in `src/theme.css`. The owner chose black with yellow (main) and blue (second), not green.
- Quick entry replaces the work sets, keeps warm-ups and can be undone, as in the design.
- `firestore.new.rules` is for the new Firebase project only. `firestore.rules` belongs to the old database.
- Only people on the guest list can use the new database: documents `guests/{email in lower case}`, added by hand in the Firebase console. Never put real addresses in this repository.
- RPE, failure and run time are never copied from an earlier training, because they are results of that day.
- Weights are stored in kg. Convert to lb only for display and typing.
- New run types are Easy, Long, Interval and Tempo (`workout.ts`). The old types in `src/types.ts` are only for the old screens and conversion.
- Unfinished in logging: weights in lb, creating own exercises, managing plans, the five-tab navigation.
- `importBackup.ts` turns an old backup and the user's answers into new data, and `importData` in `storage.ts` saves it. Existing workouts are never overwritten. The old body weight is not imported, because the old app often fell back to 75 kg.
- Unfinished: the screens for sign-in, setup, settings and import (designed, waiting for the owner's OK).

## Known bugs in the current screens
- `firestore.rules` rejects `bodyWeight`, so new profiles fail to save and starter exercises are rewritten at every load.
- `WorkoutSession.tsx` refills the form with sets already logged (duplicates), skips rows without a weight, and loses unlogged rows on a tab switch.

## Checks
`npm run lint`, `npm test`, `npm run build`. After changing rules or storage: `npm run test:rules` (needs Java; uses a local practice database).
