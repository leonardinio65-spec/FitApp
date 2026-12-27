import { ReactNode, useEffect, useRef, useState } from 'react';
import { formatNumber } from '../log/format';
import { Button, CARD } from '../log/ui';
import { ticksFor } from './scale';

interface DayValue {
  /** Calendar day, YYYY-MM-DD. */
  day: string;
  value: number;
}

export interface ChartPoint extends DayValue {
  /** The same result in words, such as "Mon 21 Dec: 60 kg × 8". */
  text: string;
}

/** An average line stops where more than this many days are missing. */
const LONGEST_GAP = 3;
const HEIGHT = 190;
const TOP = 14;
const BOTTOM = HEIGHT - 24;

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
const shortDay = (n: number) =>
  new Date(n * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** The drawing is as wide as its card, so its text keeps the same size on every screen. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(326);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => { if (e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width)); });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A straight line from one day to another, behind the results. */
export interface ChartLine { from: DayValue; to: DayValue; text: string; estimate?: boolean }

interface Drawing {
  /** The chart is as wide as the longest of these and the points. */
  lines?: ChartLine[];
  /** Drawn as a line through single dots. The points themselves are then not connected. */
  average?: DayValue[];
  /** Many points close together: small dots without a line between them. */
  dots?: boolean;
  /** Estimates look different: dashed, blue and labelled. */
  estimate?: boolean;
  /** One bar per point, from zero. Meant for weeks, so the points must be evenly spaced. */
  bars?: boolean;
  /** Smaller values are drawn higher, such as a faster pace. */
  lowIsHigh?: boolean;
  /** A dotted line across the chart. */
  target?: number;
  targetText?: string;
  /** How values are written, such as minutes as "6:05". */
  format?: (value: number) => string;
  ticks?: (low: number, high: number) => number[];
}

function Chart({ points, lines = [], average, dots = false, estimate = false, bars = false, lowIsHigh = false, target, format = String, ticks: makeTicks = ticksFor, label, chosen, onChoose }: Drawing & {
  points: ChartPoint[]; label: string; chosen: number | null; onChoose: (index: number) => void;
}) {
  const [ref, width] = useWidth();
  const right = width - 42;
  const ends = lines.flatMap(l => [l.from, l.to]);
  const values = [...points.map(p => p.value), ...ends.map(p => p.value), ...(target ? [target] : []), ...(bars ? [0] : [])];
  const ticks = makeTicks(Math.min(...values), Math.max(...values));
  const days = [...points, ...ends].map(p => dayNumber(p.day));
  const [first, last] = [Math.min(...days), Math.max(...days)];
  const x = (day: number) => 14 + ((day - first) / Math.max(1, last - first)) * (right - 22);
  const y = (value: number) => {
    const share = (value - ticks[0]) / (ticks[ticks.length - 1] - ticks[0]);
    return lowIsHigh ? TOP + share * (BOTTOM - TOP) : BOTTOM - share * (BOTTOM - TOP);
  };
  const places = points.map(p => ({ x: x(dayNumber(p.day)), y: y(p.value) }));
  const colour = estimate || average ? 'var(--color-second)' : 'var(--color-main)';
  const barWidth = Math.min(24, ((right - 22) / Math.max(1, points.length - 1)) * 0.65);
  // Never more dates than days, or the same date would appear twice.
  const count = Math.min(4, last - first + 1);
  const dates = bars ? points.filter((_, i) => (points.length - 1 - i) % 3 === 0).map(p => dayNumber(p.day))
    : count === 1 ? [first] : Array.from({ length: count }, (_, i) => Math.round(first + ((last - first) * i) / (count - 1)));
  const anchorOf = (i: number) => (bars ? 'middle' : i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle');

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={label} className="block h-auto w-full"
        onClick={e => {
          const box = e.currentTarget.getBoundingClientRect();
          const at = { x: ((e.clientX - box.left) / box.width) * width, y: ((e.clientY - box.top) / box.height) * HEIGHT };
          const distance = (p: { x: number; y: number }) => Math.hypot(p.x - at.x, bars ? 0 : (p.y - at.y) / 3);
          const nearest = places.reduce((best, p, i) => (distance(p) < distance(places[best]) ? i : best), 0);
          if (distance(places[nearest]) < 28) onChoose(nearest);
        }}>
        {ticks.map(t => (
          <g key={t}>
            <path d={`M6 ${y(t)}H${right}`} className="stroke-line" />
            <text x={width} y={y(t) + 4} textAnchor="end" className="fill-dim text-[12px]">{format(t)}</text>
          </g>
        ))}
        {dates.map((d, i) => <text key={d} x={x(d)} y={HEIGHT - 4} textAnchor={anchorOf(i)} className="fill-dim text-[12px]">{shortDay(d)}</text>)}
        {lines.map(l => (
          <path key={l.text} d={`M${x(dayNumber(l.from.day))} ${y(l.from.value)}L${x(dayNumber(l.to.day))} ${y(l.to.value)}`} strokeWidth="2" strokeLinecap="round"
            className={l.estimate ? 'stroke-second' : 'stroke-ink'} strokeDasharray={l.estimate ? '7 6' : '1 5'} />
        ))}
        {bars ? places.map((p, i) => points[i].value > 0 && (
          <path key={i} d={`M${p.x - barWidth / 2} ${BOTTOM}V${Math.min(BOTTOM, p.y + 4)}q0 -4 4 -4h${barWidth - 8}q4 0 4 4V${BOTTOM}z`} fill={colour} opacity={chosen === null || chosen === i ? 1 : 0.5} />
        )) : (
          <>
            {!average && !dots && <path d={places.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')} fill="none" stroke={colour} strokeWidth="2.5" strokeDasharray={estimate ? '4 5' : undefined} />}
            {places.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={i === chosen ? 7 : average || dots ? 2.5 : 4} strokeWidth={(average || dots) && i !== chosen ? 0 : 2} fill={estimate ? 'var(--color-card)' : colour}
                stroke={i === chosen ? 'var(--color-ink)' : estimate ? colour : 'var(--color-card)'} />
            ))}
          </>
        )}
        {average && (
          <path fill="none" className="stroke-main" strokeWidth="2.5" d={average.map((p, i) => {
            const starts = i === 0 || dayNumber(p.day) - dayNumber(average[i - 1].day) > LONGEST_GAP;
            return `${starts ? 'M' : 'L'}${x(dayNumber(p.day))} ${y(p.value)}`;
          }).join('')} />
        )}
        {target && <path d={`M6 ${y(target)}H${right}`} className="stroke-ink" strokeWidth="2" strokeDasharray="2 5" />}
      </svg>
    </div>
  );
}

export interface Info { plain: string; formula: string; source: string }

/** The title of a card with an "i" button that explains the numbers. */
export function CardHead({ title, tag, info }: { title: string; tag?: string; info: Info }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold">
          {title}
          {tag && <span className="rounded-lg border-[1.5px] border-dashed border-second px-2 text-[0.8125rem] font-semibold text-second">{tag}</span>}
        </h2>
        <button type="button" aria-label={`How is this worked out? ${title}`} aria-expanded={open} onClick={() => setOpen(!open)} className="-my-1 -mr-2.5 grid size-11 flex-none place-items-center">
          <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border-[1.5px] border-dim text-sm font-bold text-dim">i</span>
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-field p-3 text-[0.9375rem]">
          <p>{info.plain}</p><p className="font-semibold">{info.formula}</p><p className="text-dim">{info.source}</p>
        </div>
      )}
    </>
  );
}

const Legend = ({ mark, children }: { mark: string; children: ReactNode }) => (
  <span className="flex items-center gap-2"><span aria-hidden="true" className={mark} />{children}</span>
);

/** A chart with its latest value, an explanation, and the same numbers as a list. */
export function ChartCard({ title, points, value, single = 'One result so far. The line starts with the second.', unit, prefix = '', latest, empty, info, note, legend, ...drawing }: Drawing & {
  title: string;
  /** Oldest first. */
  points: ChartPoint[];
  /** The big number, when it isn't the last point. */
  value?: number;
  /** Shown under a chart with one point. */
  single?: string;
  /** Without a unit, the card has no big number. */
  unit?: string;
  prefix?: string;
  latest?: string;
  empty: string;
  info: Info;
  note?: string;
  /** What the points are, when the title doesn't say it. */
  legend?: string;
}) {
  const { average, estimate, bars, lines = [], target, targetText = 'Your target', format = formatNumber } = drawing;
  const [listOpen, setListOpen] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const picked = chosen === null ? undefined : points[chosen];
  const big = value ?? points.at(-1)?.value;

  return (
    <section className={CARD}>
      <CardHead title={title} tag={estimate ? 'Estimate' : undefined} info={info} />
      {unit && big !== undefined && (
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[1.75rem] leading-tight font-extrabold">{prefix}{format(big)}</span>
          <span className="font-bold">{unit}</span>
          <span className="text-sm text-dim">{latest}</span>
        </p>
      )}
      {note && <p className="rounded-xl bg-field px-3 py-2.5 text-[0.9375rem]">{note}</p>}
      {points.length === 0 ? <p className="text-dim">{empty}</p> : (
        <>
          <Chart {...drawing} points={points} label={`${title}, ${points.length} ${points.length === 1 ? 'result' : 'results'}`}
            chosen={chosen} onChoose={i => setChosen(i === chosen ? null : i)} />
          <p aria-live="polite" className="text-[0.9375rem] font-semibold">
            {picked?.text ?? (points.length > 1 ? `Tap a ${bars ? 'bar' : 'point'} to see its date and value.` : single)}
          </p>
          {(average || legend || target || lines.length > 0) && (
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
              {average && <><Legend mark="size-2.5 rounded-full bg-second">Single days</Legend><Legend mark="h-[3px] w-5 bg-main">7-day average</Legend></>}
              {legend && <Legend mark="h-[3px] w-5 bg-main">{legend}</Legend>}
              {target && <Legend mark="w-5 border-t-2 border-dotted border-ink">{targetText}</Legend>}
              {lines.map(l => <Legend key={l.text} mark={`w-5 border-t-2 ${l.estimate ? 'border-dashed border-second' : 'border-dotted border-ink'}`}>{l.text}</Legend>)}
            </p>
          )}
          {points.length > 1 && (
            <Button look="link" className="self-start text-[0.9375rem]" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>{listOpen ? 'Hide the list' : 'Show as a list'}</Button>
          )}
          {listOpen && <ul className="text-[0.9375rem]">{[...points].reverse().map((p, i) => <li key={i} className="border-t border-line py-2">{p.text}</li>)}</ul>}
        </>
      )}
    </section>
  );
}
