# FitApp

Workout tracker for the owner and a few friends. React 19, TypeScript, Vite, Tailwind, Firebase (Google sign-in, Firestore).
The full feature plan, with formulas and sources: https://claude.ai/artifact/CiLc5JWAgWe53uLFMKchSv
The developer specification (screens, behaviour, build order, acceptance checks): https://claude.ai/artifact/F6BBNzSjtewvzwTd4wSFEF. If the two disagree, the owner's latest message wins, then the specification.

## Working with the owner
- The owner is a beginner at coding. Explain simply and say how to try each change.
- Ask before merging. Settle the look of a main screen before building it.

## Safety
- The app uses the new Firebase project `fitapp-5219a`. Test with the emulator, never against it. The old project `gen-lang-client-0934181657` holds the owner's old training data and belongs to the old live app: don't touch it.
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

## New version
- `src/training/workout.ts` is the saved format, `draft.ts` the logging logic, `storage.ts` the Firestore access. Screens should call these and keep no rules of their own.
- `src/App.tsx` does sign-in, guest check, profile and data, then shows `src/app/MainScreen.tsx`: the five tabs and the screens inside them. `src/account/` has the sign-in screens. The profile is created automatically at the first sign-in.
- The old screens (`src/components/`, `useWorkoutStore.tsx`, `BackupCard.tsx`) are no longer shown and don't fit the new database. Replace them with the new design, don't reconnect them.
- The new website is https://fit-app-two-mu.vercel.app, built from `main`. Vercel's Node.js version is set to 24.
- The owner decided to start empty. The old data can still be imported later.
- `src/log/LogScreen.tsx` is the new logging screen (option A, the list you edit). It gets its data as props, so it isn't tied to a database. Try it with made-up data: `npm run preview:screens`.
- Colours of the new screens are named values in `src/theme.css`. The owner chose black with yellow (main) and blue (second), not green.
- The owner chose the logo "Three lines": `src/assets/logo-on-dark.svg` in the app, the browser and phone icons in `public/`. The manifest sets no `display`, so the app opens in the normal browser and Google sign-in works as usual.
- Quick entry replaces the work sets, keeps warm-ups and can be undone, as in the design.
- `firestore.new.rules` is for the new Firebase project only. `firestore.rules` belongs to the old database.
- Only people on the guest list can use the new database: documents `guests/{email in lower case}`, added by hand in the Firebase console. Never put real addresses in this repository.
- RPE, failure and run time are never copied from an earlier training, because they are results of that day.
- Weights are stored in kg. Convert to lb only for display and typing, with `src/training/units.ts`. Screens get the unit from `useUnit()`.
- A filled-in weight keeps its exact kg (`weightKg`, `startKg`, `targetKg`) until it is retyped, because the shown number is rounded. Drafts and goal forms know their own unit (`draftIn`, `goalFormIn`). A difference of up to 0.05 kg is not a record. Preview: `?lb`.
- New run types are Easy, Long, Interval and Tempo (`workout.ts`). The old types in `src/types.ts` are only for the old screens and conversion.
- All tabs stay mounted, so typed data survives a tab change. `src/app/route.ts` puts each screen in the browser history for the phone's Back button.
- Plans are edited as a `Draft` (`src/training/plan.ts`), so they share the logging logic. An empty weight in a plan is filled in from the last training.
- An exercise's type is locked once it has saved sets. Library exercises are hidden through the profile, own ones through `archived`. Nothing is deleted.
- `src/charts/` has the shared chart card and body map. Best results per exercise come from `src/training/results.ts`.
- Body weight: one entry per day (`users/{uid}/weights/{day}`), rules in `src/training/bodyWeight.ts`. Home and Progress both save through `src/progress/useSaveWeight.tsx`.
- Goals: the numbers come from `src/training/goals.ts`, the typed form from `goalForm.ts`, the screens are in `src/goals/`. Start values are filled in from the best result. A goal that measures something new starts again today. Finished goals stay in a list. The oldest open goal is on Home.
- The weekly km target is the open weekly goal, otherwise `profile.weeklyKmTarget` (`weeklyKmTarget` in `goals.ts`). Only one weekly goal can be open.
- Home shows only what exists. Targets show once the profile has them (preview: `?targets`, `?nogoals`).
- Weekly numbers, muscle levels and runs come from `src/training/summary.ts`. One workout counts as one run, and pace uses only the timed sets of one run type.
- `importBackup.ts` turns an old backup and the user's answers into new data, and `importData` in `storage.ts` saves it. Existing workouts are never overwritten. The old body weight is not imported, because the old app often fell back to 75 kg.
- The import screens (`src/settings/ImportScreens.tsx`) get their questions and report from `src/training/importQuestions.ts`. The dumbbell question comes last, because an answer about an own exercise can make it necessary. Own exercises that were never used are left out.
- The old live app has no download button, so making a backup file from it still needs a way.
- Training load (Progress, Load) is hardness × minutes (`src/training/load.ts`). Workouts without both are left out and listed. The usual week shows only when the 4 weeks before are complete.
- Best times and Riegel estimates come from `src/training/raceTimes.ts`: recent runs only, no intervals, and no jump beyond about twice the distance.
- A plan is shared as a link that holds the whole plan after `#plan=` (`src/training/sharedPlan.ts`). Weights are left out, nothing is stored on a server, and the friend is asked before anything is added. Read such links strictly, because anyone can write one.
- Settings (`src/settings/`) open from the person button on Home and belong to the Home tab. "No target" for weekly km is saved as 0.
- First setup (`src/account/SetupScreen.tsx`, rules in `src/training/setup.ts`): shown when `setupDone` is false and there are no workouts. Answers stay on the device until the end and are then saved together. Preview: `?setup`.
- Deleting an account asks for the Google sign-in again before anything is deleted, then deletes the data, the profile and the sign-in. The guest list entry stays.
- "Download my data" (`ownBackup.ts`) is the new format, version 2. `backup.ts` is the old format.
- The owner approved the whole design, and all its screens are built.

## Checks
`npm run lint`, `npm test`, `npm run build`. After changing rules or storage: `npm run test:rules` (needs Java; uses a local practice database).
