import { useEffect, useRef, useState } from 'react';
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

function LineChart({ points, average, estimate, label, chosen, onChoose }: {
  points: ChartPoint[]; average?: DayValue[]; estimate: boolean; label: string; chosen: number | null; onChoose: (index: number) => void;
}) {
  const [ref, width] = useWidth();
  const right = width - 42;
  const ticks = ticksFor(Math.min(...points.map(p => p.value)), Math.max(...points.map(p => p.value)));
  const [first, last] = [dayNumber(points[0].day), dayNumber(points[points.length - 1].day)];
  const x = (day: number) => 14 + ((day - first) / Math.max(1, last - first)) * (right - 22);
  const y = (value: number) => BOTTOM - ((value - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (BOTTOM - TOP);
  const places = points.map(p => ({ x: x(dayNumber(p.day)), y: y(p.value) }));
  const colour = estimate || average ? 'var(--color-second)' : 'var(--color-main)';
  // Never more dates than days, or the same date would appear twice.
  const count = Math.min(4, last - first + 1);
  const dates = count === 1 ? [first] : Array.from({ length: count }, (_, i) => Math.round(first + ((last - first) * i) / (count - 1)));

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={label} className="block h-auto w-full"
        onClick={e => {
          const box = e.currentTarget.getBoundingClientRect();
          const at = { x: ((e.clientX - box.left) / box.width) * width, y: ((e.clientY - box.top) / box.height) * HEIGHT };
          const distance = (p: { x: number; y: number }) => Math.hypot(p.x - at.x, (p.y - at.y) / 3);
          const nearest = places.reduce((best, p, i) => (distance(p) < distance(places[best]) ? i : best), 0);
          if (distance(places[nearest]) < 28) onChoose(nearest);
        }}>
        {ticks.map(t => (
          <g key={t}>
            <path d={`M6 ${y(t)}H${right}`} className="stroke-line" />
            <text x={width} y={y(t) + 4} textAnchor="end" className="fill-dim text-[12px]">{t}</text>
          </g>
        ))}
        {dates.map((d, i) => (
          <text key={d} x={x(d)} y={HEIGHT - 4} textAnchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'} className="fill-dim text-[12px]">{shortDay(d)}</text>
        ))}
        {!average && <path d={places.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')} fill="none" stroke={colour} strokeWidth="2.5" strokeDasharray={estimate ? '4 5' : undefined} />}
        {places.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={i === chosen ? 7 : average ? 2.5 : 4} strokeWidth={average && i !== chosen ? 0 : 2} fill={estimate ? 'var(--color-card)' : colour}
            stroke={i === chosen ? 'var(--color-ink)' : estimate ? colour : 'var(--color-card)'} />
        ))}
        {average && (
          <path fill="none" className="stroke-main" strokeWidth="2.5" d={average.map((p, i) => {
            const starts = i === 0 || dayNumber(p.day) - dayNumber(average[i - 1].day) > LONGEST_GAP;
            return `${starts ? 'M' : 'L'}${x(dayNumber(p.day))} ${y(p.value)}`;
          }).join('')} />
        )}
      </svg>
    </div>
  );
}

/** A chart with its latest value, an explanation, and the same numbers as a list. */
export function ChartCard({ title, points, average, value, single = 'One result so far. The line starts with the second.', unit, prefix = '', estimate = false, latest, empty, info }: {
  title: string;
  /** Oldest first. */
  points: ChartPoint[];
  /** Drawn as a line through single dots. The points themselves are then not connected. */
  average?: DayValue[];
  /** The big number, when it isn't the last point. */
  value?: number;
  /** Shown under a chart with one point. */
  single?: string;
  unit: string;
  prefix?: string;
  /** Estimates look different: dashed, blue and labelled. */
  estimate?: boolean;
  latest: string;
  empty: string;
  info: { plain: string; formula: string; source: string };
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const picked = chosen === null ? undefined : points[chosen];

  return (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold">
          {title}
          {estimate && <span className="rounded-lg border-[1.5px] border-dashed border-second px-2 text-[0.8125rem] font-semibold text-second">Estimate</span>}
        </h2>
        <button type="button" aria-label={`How is this worked out? ${title}`} aria-expanded={infoOpen} onClick={() => setInfoOpen(!infoOpen)} className="-my-1 -mr-2.5 grid size-11 flex-none place-items-center">
          <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border-[1.5px] border-dim text-sm font-bold text-dim">i</span>
        </button>
      </div>
      {infoOpen && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-field p-3 text-[0.9375rem]">
          <p>{info.plain}</p><p className="font-semibold">{info.formula}</p><p className="text-dim">{info.source}</p>
        </div>
      )}
      {points.length === 0 ? <p className="text-dim">{empty}</p> : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[1.75rem] leading-tight font-extrabold">{prefix}{formatNumber(value ?? points[points.length - 1].value)}</span>
            <span className="font-bold">{unit}</span>
            <span className="text-sm text-dim">{latest}</span>
          </p>
          <LineChart points={points} average={average} estimate={estimate} label={`${title}, ${points.length} ${points.length === 1 ? 'result' : 'results'}`}
            chosen={chosen} onChoose={i => setChosen(i === chosen ? null : i)} />
          <p aria-live="polite" className="text-[0.9375rem] font-semibold">
            {picked?.text ?? (points.length > 1 ? 'Tap a point to see its date and value.' : single)}
          </p>
          {average && (
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
              <span className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full bg-second" />Single days</span>
              <span className="flex items-center gap-2"><span aria-hidden="true" className="h-[3px] w-5 bg-main" />7-day average</span>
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
