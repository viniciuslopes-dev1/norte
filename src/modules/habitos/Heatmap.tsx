import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { cap, fmt, plural } from '@/lib/dates';
import type { Day, Habit } from '@/lib/types';
import { fromNum, toNum, weekday, type DayValues } from './streak';

const STEP = 18; const BOX = 15; const TOP = 22; const WEEKS = 53;
const NAMES = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Um ano de quadradinhos. Para leitor de tela vira uma lista de totais por mês. */
export const Heatmap = memo(function Heatmap({ habit: h, values, today, start, weekStart, selected, onSelect }: { habit: Habit; values: DayValues; start: Day; today: Day; weekStart: 0 | 1; selected: Day; onSelect: (d: Day) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current!.scrollLeft = box.current!.scrollWidth; }, []);
  const { cells, months } = useMemo(() => {
    const now = toNum(today); const first = now - ((weekday(now) - weekStart + 7) % 7) - (WEEKS - 1) * 7;
    const cells: { d: Day; x: number; y: number; cls: string }[] = []; const months: { key: string; x: number; done: number }[] = [];
    for (let n = first; n <= now; n++) {
      const d = fromNum(n); const col = Math.floor((n - first) / 7); const v = values.get(d) ?? 0;
      if (months.at(-1)?.key !== d.slice(0, 7)) months.push({ key: d.slice(0, 7), x: (d.endsWith('-01') && (n - first) % 7 ? col + 1 : col) * STEP, done: 0 });
      if (v >= h.target) months.at(-1)!.done++;
      cells.push({ d, x: col * STEP, y: TOP + ((n - first) % 7) * STEP, cls: v >= h.target ? 'is-done' : v > 0 ? 'is-part' : d >= start && h.days.includes(weekday(n)) ? '' : 'is-off' });
    }
    return { cells, months };
  }, [h.days, h.target, values, today, start, weekStart]);
  const sel = cells.find((c) => c.d === selected);
  return <div className={`hab-heat tone-${h.tone}`}>
    <div className="hab-heat-days" aria-hidden>{[1, 3, 5].map((r) => <span key={r} style={{ top: TOP + r * STEP }}>{NAMES[(r + weekStart) % 7]}</span>)}</div>
    <div className="hab-heat-scroll" ref={box}>
      <svg width={WEEKS * STEP} height={TOP + 7 * STEP + 1} aria-hidden onClick={(e) => { const d = (e.target as SVGElement).dataset.d; if (d) onSelect(d); }}>
        {months.map((m, i) => (i === 0 && months[1].x - m.x < 40) || m.x > (WEEKS - 2) * STEP ? null : <text key={m.key} x={m.x} y={12}>{fmt(`${m.key}-01`, 'MMM').replace('.', '')}</text>)}
        {cells.map((c) => <rect key={c.d} data-d={c.d} x={c.x} y={c.y} width={BOX} height={BOX} rx={4} className={c.cls}><title>{fmt(c.d, "d 'de' MMM")}</title></rect>)}
        {sel && <rect className="is-sel" x={sel.x} y={sel.y} width={BOX} height={BOX} rx={4} />}
      </svg>
      <ul className="sr">{months.map((m) => <li key={m.key}>{cap(fmt(`${m.key}-01`, "MMMM 'de' yyyy"))}: {plural(m.done, 'dia feito', 'dias feitos')}</li>)}</ul>
    </div>
  </div>;
});
