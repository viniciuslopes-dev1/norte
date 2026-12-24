import { addDays, addMinutes, differenceInCalendarDays, differenceInMinutes, format, getDaysInMonth, startOfWeek } from 'date-fns';
import { parse, shiftDay, toDay } from './dates';
import type { CalEvent, Day, Recurrence } from './types';

/** O dia pertence à recorrência que começou em `start`? (31 em mês curto cai no último dia; 29/02 cai em 28) */
export function matches(r: Recurrence, start: Day, day: Day): boolean {
  if (day < start || (r.until && day > r.until)) return false;
  const n = Math.max(1, r.interval || 1); const a = parse(start); const b = parse(day);
  const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  const dom = Math.min(a.getDate(), getDaysInMonth(b)) === b.getDate();
  switch (r.freq) {
    case 'daily': return differenceInCalendarDays(b, a) % n === 0;
    case 'weekly': {
      const days = r.byDay?.length ? r.byDay : [a.getDay()];
      if (!days.includes(b.getDay())) return false;
      return Math.round(differenceInCalendarDays(startOfWeek(b), startOfWeek(a)) / 7) % n === 0;
    }
    case 'monthly': return months % n === 0 && dom;
    case 'yearly': return months % (12 * n) === 0 && dom;
  }
}
/** Próximo dia da recorrência estritamente depois de `after`. */
export function nextAfter(r: Recurrence, start: Day, after: Day): Day | undefined {
  let d = shiftDay(after < start ? shiftDay(start, -1) : after, 1);
  for (let i = 0; i < 366 * 5 * Math.max(1, r.interval); i++, d = shiftDay(d, 1)) { if (r.until && d > r.until) return; if (matches(r, start, d)) return d; }
}

/** Uma ocorrência concreta de um evento. `day` = dia em que a ocorrência começa. */
export interface Occurrence { event: CalEvent; day: Day; start: string; end: string; key: string }

/** Ocorrências que tocam o intervalo [from, to] (dias, inclusivo), ordenadas. */
export function occurrences(events: CalEvent[], from: Day, to: Day): Occurrence[] {
  const out: Occurrence[] = [];
  for (const e of events) {
    const s = parse(e.start); const startDay = toDay(s);
    const mins = Math.max(0, differenceInMinutes(parse(e.end), s));
    const span = differenceInCalendarDays(parse(e.end), s);
    const push = (day: Day) => {
      if (e.exceptions?.includes(day)) return;
      const st = `${day}T${e.start.slice(11, 16) || '00:00'}`;
      const en = e.allDay ? `${shiftDay(day, span)}T23:59` : format(addMinutes(parse(st), mins), "yyyy-MM-dd'T'HH:mm");
      if (en.slice(0, 10) >= from) out.push({ event: e, day, start: st, end: en, key: `${e.id}@${day}` });
    };
    if (!e.recurrence) { if (startDay <= to) push(startDay); continue; }
    let d = shiftDay(from, -Math.max(0, span)); if (d < startDay) d = startDay;
    for (let x = parse(d); toDay(x) <= to; x = addDays(x, 1)) if (matches(e.recurrence, startDay, toDay(x))) push(toDay(x));
  }
  return out.sort((a, b) => Number(b.event.allDay) - Number(a.event.allDay) || a.start.localeCompare(b.start) || a.event.title.localeCompare(b.event.title));
}

const F = { daily: ['dia', 'dias'], weekly: ['semana', 'semanas'], monthly: ['mês', 'meses'], yearly: ['ano', 'anos'] } as const;
const W = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export function describeRecurrence(r?: Recurrence): string {
  if (!r) return 'Não repete';
  const wk = r.byDay?.slice().sort().join('');
  if (r.freq === 'weekly' && r.interval === 1 && wk === '12345') return 'Dias de semana';
  const base = r.interval === 1 ? { daily: 'Todo dia', weekly: 'Toda semana', monthly: 'Todo mês', yearly: 'Todo ano' }[r.freq] : `A cada ${r.interval} ${F[r.freq][1]}`;
  return r.freq === 'weekly' && r.byDay?.length ? `${base}: ${r.byDay.slice().sort().map((d) => W[d]).join(', ')}` : base;
}
