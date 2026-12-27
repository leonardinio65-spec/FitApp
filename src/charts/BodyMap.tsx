import { useId } from 'react';
import { Muscle } from '../training/exerciseLibrary';

/* Half a body each. The other half is the same, mirrored. */
const SHAPES: Record<'Front' | 'Back', { body: string; muscles: [Muscle, string][] }> = {
  Front: {
    body: 'M70 34H80V160L79 178L70 170L52 156L54 100L46 86L52 58L70 50ZM22 177C16 180 13 190 16 197C20 199 25 192 26 180ZM52 236H67L66 254H51ZM54 304H64V318C58 322 47 322 46 318Z',
    muscles: [
      ['Traps', 'M71 44L71 50C65 54 59 56 52 57L60 60L79 58L79 47Z'],
      ['Front delts', 'M52 59C58 60 62 62 63 64C58 70 52 78 47 84C43 80 43 66 52 59Z'],
      ['Side delts', 'M49 59C38 62 33 72 34 88C38 90 42 88 44 85C40 76 42 66 49 59Z'],
      ['Chest', 'M79 62L66 63C58 68 52 78 50 86C56 98 70 100 79 94Z'],
      ['Biceps', 'M46 88C41 90 37 91 34 92C29 104 28 116 29 127C33 130 38 129 41 126C45 114 48 102 46 88Z'],
      ['Forearms', 'M28 131C32 135 37 134 40 130C39 146 32 164 25 178L17 175C18 158 22 142 28 131Z'],
      ['Abs', 'M79 98L79 158L70 154C65 140 64 118 64 101C69 101 75 101 79 98Z'],
      ['Obliques', 'M61 101C57 99 54 97 52 94C53 108 55 120 56 130C55 140 54 146 54 151L68 154C63 138 61 118 61 101Z'],
      ['Quads', 'M53 156C47 172 45 200 50 232C54 240 64 240 67 232C71 212 71 190 66 168Z'],
      ['Adductors', 'M70 163L79 168L78 180C77 196 74 210 72 218C73 196 73 180 70 163Z'],
      ['Calves', 'M50 252C46 268 48 288 53 306L63 306C68 290 70 270 67 252C62 256 55 256 50 252Z'],
    ],
  },
  Back: {
    body: 'M70 34H80V196L78 192L50 188L58 152L53 98L46 86L50 58L70 50ZM22 177C16 180 13 190 16 197C20 199 25 192 26 180ZM53 236H68L67 248H52ZM54 302H63V318C58 322 48 322 47 318Z',
    muscles: [
      ['Traps', 'M79 44L71 46C67 54 58 57 51 58C60 64 70 80 79 102Z'],
      ['Rear delts', 'M50 60C42 64 40 74 42 84C50 80 58 74 62 68C58 64 54 61 50 60Z'],
      ['Side delts', 'M46 60C37 63 33 73 34 88L40 86C38 76 40 66 46 60Z'],
      ['Upper back', 'M64 71C58 77 52 82 47 86C49 92 51 95 53 97C62 97 70 100 77 105C74 90 70 79 64 71Z'],
      ['Lats', 'M52 99C52 114 55 128 60 138L79 119L78 108C70 102 61 100 52 99Z'],
      ['Lower back', 'M79 122L61 141L60 152C66 150 74 152 79 156Z'],
      ['Triceps', 'M44 88C39 90 36 91 34 92C29 104 28 118 29 127L41 127C45 114 47 100 44 88Z'],
      ['Forearms', 'M28 131C32 135 37 134 40 130C39 146 32 164 25 178L17 175C18 158 22 142 28 131Z'],
      ['Glutes', 'M58 154C66 152 75 155 79 159L79 190C70 196 56 194 50 188C49 174 52 162 58 154Z'],
      ['Hamstrings', 'M50 191C56 197 70 198 77 194C76 210 72 226 68 238L53 238C48 222 47 204 50 191Z'],
      ['Calves', 'M52 246C45 262 46 282 54 304L63 304C70 286 71 262 67 246Z'],
    ],
  },
};

export interface MuscleLook {
  /** A colour, or 'stripes'. */
  fill: string;
  stroke: string;
  chosen?: boolean;
}

/** Front and back of a body, with every muscle in the look it is given. Tapping is extra: offer a list with the same choices. */
export function BodyMap({ lookOf, label, onPick, className = 'max-w-[14.375rem]' }: {
  lookOf: (muscle: Muscle) => MuscleLook; label: string; onPick?: (muscle: Muscle) => void; className?: string;
}) {
  const id = useId().replace(/\W/g, '');
  return (
    <div className={`mx-auto grid w-full grid-cols-2 gap-2 ${className}`}>
      {(['Front', 'Back'] as const).map(side => {
        const half = (
          <>
            <path d={SHAPES[side].body} className="fill-field stroke-field" strokeWidth="5" strokeLinejoin="round" />
            {SHAPES[side].muscles.map(([muscle, d]) => {
              const { fill, stroke, chosen } = lookOf(muscle);
              return (
                <path key={muscle} d={d} fill={fill === 'stripes' ? `url(#${id}${side})` : fill} stroke={chosen ? 'var(--color-ink)' : stroke}
                  strokeWidth={chosen ? 3 : 1.5} strokeLinejoin="round" pointerEvents="all" className={onPick && 'cursor-pointer'} onClick={onPick && (() => onPick(muscle))} />
              );
            })}
          </>
        );
        return (
          <div key={side} className="flex flex-col gap-1">
            <svg viewBox="8 2 144 322" role="img" aria-label={`${side} of the body. ${label}`} className="block h-auto w-full">
              <defs>
                <pattern id={id + side} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <path d="M0 0H6V6H0z" className="fill-stripe-light" /><path d="M0 0V6" className="stroke-stripe-dark" strokeWidth="3" />
                </pattern>
              </defs>
              <ellipse cx="80" cy="20" rx="13" ry="16" className="fill-field" />
              <g>{half}</g>
              <g transform="translate(160 0) scale(-1 1)">{half}</g>
            </svg>
            <span className="text-center text-[0.8125rem] text-dim">{side}</span>
          </div>
        );
      })}
    </div>
  );
}
