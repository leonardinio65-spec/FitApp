import type { Profile } from './workout';

/*
 * Weights are stored in kg, whatever the user chose. The unit only changes how they are shown and typed.
 * A weight that was filled in and not retyped keeps its exact stored value, because 60 kg is shown as
 * 132.3 lb, and reading that back would give 60.01 kg.
 */

export type Unit = Profile['unit'];

const KG_PER_LB = 0.45359237;
const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;

/** Accepts "62.5" and "62,5". NaN for anything else. */
export const parseNumber = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(',', '.')) : NaN);

export const fromKg = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg / KG_PER_LB);

/** Four decimals are enough to show every typed pound again as it was. */
export const toKg = (value: number, unit: Unit) => (unit === 'kg' ? value : round(value * KG_PER_LB, 4));

/** Lifted weights keep two decimals in kg, because plates of 1.25 kg make numbers such as 61.25. */
export const showWeight = (kg: number, unit: Unit) => String(round(fromKg(kg, unit), unit === 'kg' ? 2 : 1));

/** The typed weight in kg, or NaN. `filledIn` is the stored weight that the text came from. */
export const readWeight = (text: string, unit: Unit, filledIn?: number) =>
  (filledIn !== undefined && text === showWeight(filledIn, unit) ? filledIn : toKg(parseNumber(text), unit));
