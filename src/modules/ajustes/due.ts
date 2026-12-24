/** Regra pura dos lembretes: o que já deveria ter avisado neste instante. */
import { addMinutes } from 'date-fns';
import { diffDays, fmt, fmtMin, parse, shiftDay, toDay } from '@/lib/dates';
import { dayItems } from '@/lib/dayItems';
import { occurrences } from '@/lib/recurrence';
import type { Bill, CalEvent, Habit, HabitLog, Med, MedLog, Person, Task } from '@/lib/types';

export interface Reminder { /** identifica o aviso: cada chave só avisa uma vez */ key: string; at: number; title: string; body: string; route: string }
export interface ReminderSources { events: CalEvent[]; tasks: Task[]; habits: Habit[]; habitLogs: HabitLog[]; meds: Med[]; medLogs: MedLog[]; bills: Bill[]; people: Person[] }

/** Quem abre o app atrasado ainda recebe o aviso por este tempo; depois disso ele só atrapalha. */
const LATE = 3 * 60;
const EVENT_LATE = 10;
const MORNING = '09:00';

function when(start: Date, allDay: boolean, now: Date): string {
  const days = diffDays(toDay(start), toDay(now)); const mins = Math.ceil((+start - +now) / 60_000);
  const day = days === 0 ? 'Hoje' : days === 1 ? 'Amanhã' : fmt(start, "d 'de' MMMM");
  if (allDay) return `${day}, o dia todo`;
  if (mins <= 0) return `Começou às ${fmt(start, 'HH:mm')}`;
  return mins <= 90 ? `Começa em ${fmtMin(mins)}` : `${day} às ${fmt(start, 'HH:mm')}`;
}

export function dueReminders(s: ReminderSources, now: Date): Reminder[] {
  const out: Reminder[] = []; const day = toDay(now); const dow = now.getDay(); const t = +now;
  // `born`: item criado depois da hora do aviso não avisa na cara de quem acabou de criar
  const push = (key: string, at: Date, until: Date, born: number | undefined, title: string, body: string, route: string) => {
    if (+at <= t && t < +until && +at >= (born ?? 0)) out.push({ key, at: +at, title, body, route });
  };
  const timed = (key: string, time: string, born: number, title: string, body: string, route: string) => { const at = parse(`${day}T${time}`); push(`${key}@${day}T${time}`, at, addMinutes(at, LATE), born, title, body, route); };

  const events = s.events.filter((e) => e.reminders?.length);
  const ahead = Math.max(0, ...events.flatMap((e) => e.reminders!));
  for (const o of events.length ? occurrences(events, shiftDay(day, -1), shiftDay(day, Math.ceil(ahead / 1440) + 1)) : []) {
    const { event: e } = o; const start = parse(e.allDay ? `${o.day}T${MORNING}` : o.start);
    const until = e.allDay ? parse(`${shiftDay(o.day, 1)}T00:00`) : addMinutes(start, EVENT_LATE);
    // com vários avisos vencidos, só o mais próximo do evento interessa
    const min = Math.min(...e.reminders!.filter((m) => +addMinutes(start, -m) <= t));
    if (Number.isFinite(min)) push(`e/${o.key}/${o.start}/${min}`, addMinutes(start, -min), until, e.createdAt, e.title, [when(start, e.allDay, now), e.location].filter(Boolean).join(', '), `agenda/${e.id}`);
  }
  for (const k of s.tasks) if (k.status !== 'done' && k.due === day && k.dueTime) timed(`t/${k.id}`, k.dueTime, k.createdAt, k.title, `Tarefa das ${k.dueTime}`, `tarefas/${k.id}`);

  const logs = new Map(s.habitLogs.filter((l) => l.day === day).map((l) => [l.habitId, l.value]));
  for (const h of s.habits) if (h.time && !h.archived && h.days.includes(dow) && (logs.get(h.id) ?? 0) < h.target) timed(`h/${h.id}`, h.time, h.createdAt, h.name, `Hábito das ${h.time}`, 'habitos');

  const taken = new Set(s.medLogs.filter((l) => l.day === day).map((l) => `${l.medId}:${l.time}`));
  for (const m of s.meds) if (m.active && m.days.includes(dow) && (!m.until || m.until >= day))
    for (const time of m.times) if (time && !taken.has(`${m.id}:${time}`)) timed(`m/${m.id}`, time, m.createdAt, `Hora do remédio: ${m.name}`, [m.dose, `às ${time}`].filter(Boolean).join(', '), 'saude');

  const nine = parse(`${day}T${MORNING}`); const night = parse(`${shiftDay(day, 1)}T00:00`);
  const born = new Map([...s.bills, ...s.people].map((x) => [x.id, x.createdAt]));
  for (const i of dayItems({ events: [], tasks: [], docs: [], homeTasks: [], bills: s.bills, people: s.people }, day, day)) if (!i.done)
    push(`${i.key}@${day}`, nine, night, born.get(i.refId), i.kind === 'conta' ? `Conta vence hoje: ${i.title}` : i.title, i.detail ?? 'Mande uma mensagem hoje', i.route);
  return out.sort((a, b) => a.at - b.at || a.title.localeCompare(b.title));
}
