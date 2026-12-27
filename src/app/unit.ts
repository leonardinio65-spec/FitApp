import { createContext, useContext } from 'react';
import type { Unit } from '../training/units';

/** The unit from the profile, for every screen that shows or reads a weight. */
export const UnitContext = createContext<Unit>('kg');
export const useUnit = () => useContext(UnitContext);
