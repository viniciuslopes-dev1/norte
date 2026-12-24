/** Junta tudo que acontece num dia vindo de módulos diferentes. Usado por Hoje, Agenda, lembretes. */
import { getDaysInMonth } from 'date-fns';
import { useMemo } from 'react';
import { diffDays, parse, shiftDay, today } from './dates';
import { occurrences } from './recurrence';
import { useCollection } from './store';
import type { Bill, CalEvent, Day, DocItem, HomeTask, Person, Task, Tone } from './types';

export interface DayItem {
  key: string; kind: 'evento' | 'tarefa' | 'aniversario' | 'conta' | 'documento' | 'casa';
  day: Day; title: string; tone: Tone;
  /** 'HH:mm'; ausente = dia inteiro */
  time?: string; endTime?: string;
  detail?: string; done?: boolean;
  /** id do registro de origem e rota para abrir */
  refId: string; route: string;
}
export const billDay = (b: Bill, month: string): Day => `${month}-${String(Math.min(b.dueDay, getDaysInMonth(parse(`${month}-01`)))).padStart(2, '0')}`;
export const homeDue = (h: HomeTask): Day => (h.lastDone ? shiftDay(h.lastDone, h.everyDays) : today());
export function birthdayOn(p: Person, year: number): Day | undefined {
  const md = p.birthday?.slice(-5); if (!md) return;
  return md === '02-29' && getDaysInMonth(new Date(year, 1)) < 29 ? `${year}-02-28` : `${year}-${md}`;
}
export interface Sources { events: CalEvent[]; tasks: Task[]; people: Person[]; bills: Bill[]; docs: DocItem[]; homeTasks: HomeTask[] }
export function dayItems(s: Sources, from: Day, to: Day): DayItem[] {
  const out: DayItem[] = []; const inside = (d?: Day): d is Day => !!d && d >= from && d <= to;
  for (const o of occurrences(s.events, from, to)) {
    // evento de vários dias aparece em cada dia do intervalo
    for (let d = o.start.slice(0, 10) < from ? from : o.start.slice(0, 10); d <= to && d <= o.end.slice(0, 10); d = shiftDay(d, 1)) {
      const first = d === o.day; const endsHere = d === o.end.slice(0, 10);
      if (!first && endsHere && o.end.endsWith('T00:00')) break;
      out.push({ key: `${o.key}/${d}`, kind: 'evento', day: d, title: o.event.title, tone: o.event.tone, time: o.event.allDay || !first ? undefined : o.start.slice(11), endTime: o.event.allDay || !endsHere ? undefined : o.end.slice(11), detail: o.event.location, refId: o.event.id, route: `agenda/${o.event.id}` });
    }
  }
  for (const t of s.tasks) if (inside(t.due)) out.push({ key: `t/${t.id}`, kind: 'tarefa', day: t.due, title: t.title, tone: t.priority === 1 ? 'coral' : t.priority === 2 ? 'sol' : 'pedra', time: t.dueTime, done: t.status === 'done', refId: t.id, route: `tarefas/${t.id}` });
  for (const p of s.people) for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) {
    const d = birthdayOn(p, y); if (!inside(d)) continue;
    const by = p.birthday!.startsWith('--') ? 0 : +p.birthday!.slice(0, 4); if (by > y) continue;
    out.push({ key: `p/${p.id}/${y}`, kind: 'aniversario', day: d, title: `Aniversário de ${p.name}`, tone: 'rosa', detail: by && y > by ? `${y - by} anos` : undefined, refId: p.id, route: `pessoas/${p.id}` });
  }
  for (const b of s.bills) if (b.active) {
    let m = from.slice(0, 7);
    while (m <= to.slice(0, 7)) {
      const d = billDay(b, m);
      if (inside(d)) out.push({ key: `b/${b.id}/${m}`, kind: 'conta', day: d, title: b.name, tone: 'folha', done: b.paidMonths.includes(m), detail: (b.cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), refId: b.id, route: 'financas' });
      const [y, mo] = m.split('-').map(Number); m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
    }
  }
  for (const d of s.docs) if (inside(d.expires)) out.push({ key: `d/${d.id}`, kind: 'documento', day: d.expires, title: `Vence: ${d.name}`, tone: 'coral', refId: d.id, route: 'casa/documentos' });
  for (const h of s.homeTasks) { const d = homeDue(h); if (inside(d)) out.push({ key: `h/${h.id}`, kind: 'casa', day: d, title: h.name, tone: 'ceu', detail: h.room, refId: h.id, route: 'casa' }); }
  return out.sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title));
}
export function useDayItems(from: Day, to: Day): DayItem[] {
  const events = useCollection('events'), tasks = useCollection('tasks'), people = useCollection('people'), bills = useCollection('bills'), docs = useCollection('docs'), homeTasks = useCollection('homeTasks');
  return useMemo(() => dayItems({ events, tasks, people, bills, docs, homeTasks }, from, to), [events, tasks, people, bills, docs, homeTasks, from, to]);
}
export const isOverdue = (t: Task) => t.status !== 'done' && !!t.due && diffDays(t.due, today()) < 0;
