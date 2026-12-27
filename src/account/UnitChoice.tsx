import { Choice } from '../log/ui';
import { Unit } from '../training/units';

const UNITS: [Unit, string][] = [['kg', 'Kilograms (kg)'], ['lb', 'Pounds (lb)']];

/** The first setup and the settings ask the same. */
export const UnitChoice = ({ unit, disabled, onChange }: { unit: Unit; disabled?: boolean; onChange: (unit: Unit) => void }) => (
  <div role="group" aria-label="Weight unit" className="grid flex-none grid-cols-2 gap-2">
    {UNITS.map(([value, name]) => (
      <Choice key={value} on={unit === value} disabled={disabled} className="h-13! rounded-xl px-2" onClick={() => value !== unit && onChange(value)}>{name}</Choice>
    ))}
  </div>
);
