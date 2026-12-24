/** Contas do dia: quanto está planejado e o que vem a seguir. */
import { fmtMin, shiftDay } from '@/lib/dates';
import type { DayItem } from '@/lib/dayItems';
import { occurrences } from '@/lib/recurrence';
import type { CalEvent, Day, Goal, Task, Tone } from '@/lib/types';

export const DAY_MIN = 1440;
export const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export interface Block { key: string; from: number; to: number; tone: Tone }

/** Une compromissos e tarefas com hora (sobreposição conta uma vez) e soma as estimativas sem hora. Dia inteiro não ocupa horas. */
export function planOf(events: CalEvent[], tasks: Task[], day: Day) {
  const blocks: Block[] = []; let loose = 0;
  const at = (s: string) => (s.slice(0, 10) < day ? 0 : s.slice(0, 10) > day ? DAY_MIN : minutes(s.slice(11)));
  for (const o of occurrences(events, day, day)) {
    if (o.event.allDay) continue;
    const from = at(o.start), to = at(o.end); if (to > from) blocks.push({ key: o.key, from, to, tone: o.event.tone });
  }
  for (const t of tasks) {
    if (t.due !== day || !t.estimateMin) continue;
    if (!t.dueTime) { loose += t.estimateMin; continue; }
    const from = minutes(t.dueTime); blocks.push({ key: t.id, from, to: Math.min(DAY_MIN, from + t.estimateMin), tone: t.priority === 1 ? 'coral' : 'pedra' });
  }
  blocks.sort((a, b) => a.from - b.from);
  let sum = 0, end = 0;
  for (const b of blocks) { sum += Math.max(0, b.to - Math.max(b.from, end)); end = Math.max(end, b.to); }
  return { blocks, loose, total: Math.min(DAY_MIN, sum + loose) };
}

/** Compromisso em curso. Sem fim no mesmo dia, segue até a meia-noite. */
export function isOngoing(i: DayItem, now: number) {
  if (i.kind !== 'evento' || !i.time) return false;
  return minutes(i.time) <= now && now < (i.endTime ? minutes(i.endTime) : DAY_MIN);
}

export function nextUp(items: DayItem[], day: Day, now: number): { text: string; /** hora ou prazo, nunca cortado */ when?: string; item?: DayItem } {
  const mine = items.filter((i) => i.day === day);
  const next = mine.find((i) => i.time && !i.done && minutes(i.time) > now);
  const current = mine.filter((i) => isOngoing(i, now)).pop();
  if (current && !(next && minutes(next.time!) - now <= 30)) return { text: current.title, when: current.endTime ? `agora, até ${current.endTime}` : 'agora', item: current };
  if (next) return { text: next.title, when: `às ${next.time}, em ${fmtMin(minutes(next.time!) - now)}`, item: next };
  const left = mine.filter((i) => i.kind === 'tarefa' && !i.done).length;
  if (left) return { text: left === 1 ? 'Falta uma tarefa para fechar o dia' : `Faltam ${left} tarefas para fechar o dia` };
  const first = items.find((i) => i.day === shiftDay(day, 1) && i.time && !i.done);
  if (first) return { text: first.title, when: `amanhã às ${first.time}`, item: first };
  return { text: mine.length ? 'Nada mais marcado para hoje' : 'O dia está em aberto' };
}

export function goalProgress(g: Goal) {
  if (g.target) return (g.current ?? 0) / g.target;
  return g.milestones.length ? g.milestones.filter((m) => m.done).length / g.milestones.length : 0;
}

/** Próximos três períodos livres para começar um dia vazio. */
export function openSlots(day: Day, now: number) {
  const periods = [{ h: 9, name: 'de manhã', tone: 'rosa' }, { h: 14, name: 'à tarde', tone: 'ceu' }, { h: 19, name: 'à noite', tone: 'uva' }] as const;
  return [0, 1].flatMap((n) => periods.filter((p) => n || p.h * 60 > now).map((p) => {
    const d = shiftDay(day, n), hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
    return { label: `${n ? 'Amanhã' : 'Hoje'} ${p.name}`, tone: p.tone as Tone, time: hh(p.h), start: `${d}T${hh(p.h)}`, end: `${d}T${hh(p.h + 1)}` };
  })).slice(0, 3);
}
export const greeting = (h: number) => (h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde');
