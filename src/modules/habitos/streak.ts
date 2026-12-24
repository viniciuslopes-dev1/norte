/** Contas de sequência e frequência. Puro: recebe os registros e o dia de hoje. Dias viram números inteiros para percorrer anos sem custo. */
import type { Day, Habit } from '@/lib/types';

export type DayValues = ReadonlyMap<Day, number>;
type Rule = Pick<Habit, 'days' | 'target'>;

export const toNum = (d: Day) => { const [y, m, x] = d.split('-').map(Number); return Date.UTC(y, m - 1, x) / 864e5; };
export const fromNum = (n: number): Day => { const d = new Date(n * 864e5); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
/** 0 = domingo */
export const weekday = (n: number) => (((n + 4) % 7) + 7) % 7;

export interface Stats {
  current: number; best: number; total: number;
  /** primeiro dia do hábito: criação ou registro mais antigo */
  start: Day;
  /** dias previstos nos últimos 30 (desde que o hábito existe) */
  last30: { done: number; planned: number };
  /** por dia da semana, 0 = domingo */
  byWeekday: { done: number; planned: number }[];
  bestWeekday?: number;
}

export function habitStats(h: Rule, values: DayValues, today: Day, since: Day = today): Stats {
  const now = toNum(today); const done = new Set<number>(); let start = Math.min(toNum(since), now);
  for (const [d, v] of values) if (v > 0) { const n = toNum(d); if (n > now) continue; if (v >= h.target) done.add(n); if (n < start) start = n; }

  const byWeekday = Array.from({ length: 7 }, () => ({ done: 0, planned: 0 })); const last30 = { done: 0, planned: 0 };
  let run = 0; let best = 0;
  for (let n = start; n <= now; n++) {
    const w = weekday(n); if (!h.days.includes(w)) continue;
    const ok = done.has(n);
    if (!ok && n === now) continue; // hoje ainda está em aberto
    run = ok ? run + 1 : 0; if (run > best) best = run;
    byWeekday[w].planned++; if (ok) byWeekday[w].done++;
    if (n > now - 30) { last30.planned++; if (ok) last30.done++; }
  }

  let bestWeekday: number | undefined; let top = 0;
  byWeekday.forEach((x, w) => { const rate = x.planned ? x.done / x.planned : 0; if (rate > top || (rate === top && rate > 0 && x.done > byWeekday[bestWeekday!].done)) { top = rate; bestWeekday = w; } });
  return { current: run, best, total: done.size, start: fromNum(start), last30, byWeekday, bestWeekday };
}
