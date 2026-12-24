import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cap, fmt, parse, plural, WEEKDAYS, WEEKDAY_LETTERS } from '@/lib/dates';
import type { Day } from '@/lib/types';
import { cx } from '@/ui';
import { createAt, monthGrid, onDay, openEntry, packBars, type Entry } from './model';

const full = (d: Day) => fmt(d, "EEEE, d 'de' MMMM");

/** Grade compacta com pontos: celular e painel lateral. */
export function MonthDots({ day, today, weekStart, entries, onPick }: { day: Day; today: Day; weekStart: 0 | 1; entries: Entry[]; onPick: (d: Day) => void }) {
  const weeks = useMemo(() => monthGrid(day, weekStart), [day, weekStart]);
  const byDay = useMemo(() => new Map(weeks.flat().map((d) => [d, onDay(entries, d)])), [weeks, entries]);
  return <div className="ag-dots">
    {weeks[0].map((d) => { const w = parse(d).getDay(); return <span key={d} className="ag-dots-wd"><abbr title={WEEKDAYS[w]}>{WEEKDAY_LETTERS[w]}</abbr></span>; })}
    {weeks.flat().map((d) => {
      const list = byDay.get(d)!; const tones = [...new Set(list.map((e) => e.tone))].slice(0, 4);
      return <button type="button" key={d} className={cx('ag-dot-day', d.slice(0, 7) !== day.slice(0, 7) && 'is-out', d === today && 'is-today')} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined}
        aria-label={`${full(d)}${list.length ? `, ${plural(list.length, 'item', 'itens')}` : ''}`} onClick={() => onPick(d)}><b className="num">{+d.slice(8)}</b><span>{tones.map((t) => <i key={t} className={`tone-${t}`} />)}</span></button>;
    })}
  </div>;
}

const HEAD = 34, LANE = 25;
export function MonthWide({ day, today, weekStart, entries, onDay: open }: { day: Day; today: Day; weekStart: 0 | 1; entries: Entry[]; onDay: (d: Day) => void }) {
  const weeks = useMemo(() => monthGrid(day, weekStart), [day, weekStart]);
  const packed = useMemo(() => weeks.map((w) => packBars(entries, w)), [weeks, entries]);
  const ref = useRef<HTMLDivElement>(null); const [h, setH] = useState(0);
  useLayoutEffect(() => { const el = ref.current!; const f = () => setH(el.clientHeight); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, []);
  const fit = Math.max(1, Math.floor((h / weeks.length - HEAD - 4) / LANE));
  return <div className="ag-month">
    <div className="ag-month-wd">{weeks[0].map((d) => <span key={d}>{cap(fmt(d, 'EEEE').replace('-feira', ''))}</span>)}</div>
    <div className="ag-weeks" ref={ref}>{h > 0 && weeks.map((w, k) => {
      const bars = packed[k]; const over = w.map((_, i) => bars.some((b) => b.lane >= fit && b.a <= i && b.b >= i));
      const isHidden = (b: (typeof bars)[number]) => b.lane >= fit || (b.lane === fit - 1 && over.slice(b.a, b.b + 1).some(Boolean));
      return <div key={w[0]} className="ag-week">
        {w.map((d, i) => <div key={d} className={cx('ag-cell', d.slice(0, 7) !== day.slice(0, 7) && 'is-out', d === today && 'is-today')} style={{ gridColumn: i + 1 }} onClick={() => createAt(d)}><button type="button" className="num" aria-label={`Abrir ${full(d)}`} aria-current={d === today ? 'date' : undefined} onClick={(e) => { e.stopPropagation(); open(d); }}>{+d.slice(8)}</button></div>)}
        {bars.filter((b) => !isHidden(b)).map((b) => <button type="button" key={b.e.key} title={b.e.title} className={cx(b.e.timed ? 'ag-line' : 'ag-bar', `tone-${b.e.tone}`, `is-${b.e.kind}`, b.e.done && 'is-done')} style={{ gridColumn: `${b.a + 1} / ${b.b + 2}`, gridRow: b.lane + 2 }} onClick={() => openEntry(b.e)}>
          {b.e.timed && <><i /><time className="num">{b.e.start.slice(11)}</time></>}<span>{b.e.title}</span></button>)}
        {w.map((d, i) => { const n = bars.filter((b) => isHidden(b) && b.a <= i && b.b >= i).length; return n > 0 && <button type="button" key={d} className="ag-plus" style={{ gridColumn: i + 1, gridRow: fit + 1 }} aria-label={`Mais ${n} em ${full(d)}`} onClick={() => open(d)}>+{n}</button>; })}
      </div>;
    })}</div>
  </div>;
}
