/** Quanto do dia já tem dono: número grande e o dia inteiro numa faixa, com o sol no agora. */
import { useMemo } from 'react';
import { fmtMin, toDay, useNow } from '@/lib/dates';
import type { Day } from '@/lib/types';
import { busy, createAt, hhmm, layoutDay, type Entry } from './model';

export function DayPlan({ day, entries }: { day: Day; entries: Entry[] }) {
  const now = useNow(); const isToday = day === toDay(now); const nowMin = now.getHours() * 60 + now.getMinutes();
  const segs = useMemo(() => layoutDay(entries, day), [entries, day]); const blocks = useMemo(() => busy(segs), [segs]);
  const total = blocks.reduce((t, [a, b]) => t + b - a, 0); const pct = Math.round((total / 1440) * 100);
  // maior janela livre entre 8h e 22h, do agora em diante
  const free = useMemo(() => {
    let cur = Math.max(480, isToday ? Math.ceil(nowMin / 15) * 15 : 0), best: [number, number] = [0, 0];
    for (const [a, b] of [...blocks, [1320, 1320] as const]) { const f = Math.min(a, 1320); if (f - cur > best[1] - best[0]) best = [cur, f]; cur = Math.max(cur, b); }
    return best[1] - best[0] >= 30 ? best : undefined;
  }, [blocks, isToday, nowMin]);
  return <section className="ag-plan" aria-label="Dia planejado">
    <p className="ag-plan-n"><b className="num">{pct}%</b><span>{total > 0 ? `planejado, ${fmtMin(total)} de 24h` : 'do dia planejado'}</span></p>
    <div className="ag-plan-bar" aria-hidden>{segs.map((s) => <i key={s.e.key} className={`tone-${s.e.tone}`} style={{ left: `${(s.s / 1440) * 100}%`, width: `${((s.f - s.s) / 1440) * 100}%` }} />)}{isToday && <em style={{ left: `${(nowMin / 1440) * 100}%` }} />}</div>
    <div className="ag-plan-h" aria-hidden>{[0, 6, 12, 18, 24].map((h) => <span key={h}>{h}h</span>)}</div>
    {free && <button type="button" className="ag-plan-free" onClick={() => createAt(day, free[0], Math.min(free[1], free[0] + 60))}>Livre das {hhmm(free[0])} às {hhmm(free[1])}</button>}
  </section>;
}
