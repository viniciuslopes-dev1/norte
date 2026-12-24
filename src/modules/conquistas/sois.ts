/** Sóis: a moeda do Norte. Tudo é calculado dos registros, nada é guardado além das compras. */
import { useMemo } from 'react';
import { parse, shiftDay, toDay, useNow, weekOf } from '@/lib/dates';
import { useCollection, useSettings } from '@/lib/store';
import type { Day, FocusSession, Goal, Habit, HabitLog, HealthDay, JournalEntry, Purchase, Review, Task } from '@/lib/types';

export type Origin = 'tarefa' | 'urgente' | 'habito' | 'dia-completo' | 'foco' | 'diario' | 'etapa' | 'meta' | 'revisao' | 'agua';
/** Teto diário somando tarefas comuns e urgentes. */
export const TASK_CAP = 100;
export const ORIGINS: { id: Origin; label: string; rule: string }[] = [
  { id: 'tarefa', label: 'Tarefas', rule: `10 por tarefa, até ${TASK_CAP} por dia` },
  { id: 'urgente', label: 'Tarefas urgentes', rule: '20 por tarefa, no mesmo limite' },
  { id: 'habito', label: 'Hábitos', rule: '5 por hábito cumprido no dia' },
  { id: 'dia-completo', label: 'Todos os hábitos do dia', rule: '10 a mais no dia' },
  { id: 'foco', label: 'Foco', rule: '1 a cada 5 minutos' },
  { id: 'diario', label: 'Diário', rule: '5 por dia escrito' },
  { id: 'etapa', label: 'Etapas de metas', rule: '25 por etapa, somadas só no total' },
  { id: 'meta', label: 'Metas concluídas', rule: '100 por meta' },
  { id: 'revisao', label: 'Revisão semanal', rule: '30 por semana' },
  { id: 'agua', label: 'Água na meta', rule: '3 por dia' },
];

/** Ganho de uma origem num dia. `count` = quantos registros (minutos, no foco). Etapa de meta não guarda data: vem sem `day`. */
export interface Gain { day?: Day; origin: Origin; count: number; points: number }
export interface EarnSource {
  tasks: Task[]; habits: Habit[]; habitLogs: HabitLog[]; focus: FocusSession[]; journal: JournalEntry[];
  goals: Goal[]; reviews: Review[]; health: HealthDay[]; waterGoalMl: number;
}

const dayOf = (ms: number) => toDay(new Date(ms));

export function earn(s: EarnSource, today: Day): Gain[] {
  const counts = new Map<string, number>();
  const add = (day: Day, origin: Origin, n = 1) => { if (day <= today) counts.set(`${day}/${origin}`, (counts.get(`${day}/${origin}`) ?? 0) + n); };

  for (const t of s.tasks) if (t.status === 'done') add(dayOf(t.doneAt ?? t.updatedAt), t.priority === 1 ? 'urgente' : 'tarefa');
  for (const f of s.focus) if (f.minutes > 0) add(f.day, 'foco', f.minutes);
  for (const j of s.journal) if (j.text.trim()) add(j.day, 'diario');
  for (const h of s.health) if (s.waterGoalMl > 0 && (h.waterMl ?? 0) >= s.waterGoalMl) add(h.day, 'agua');
  for (const r of s.reviews) if (r.wins.trim() || r.stuck.trim() || r.next.trim()) {
    const made = dayOf(r.createdAt); const end = shiftDay(r.week, 6);
    add(made < r.week ? r.week : made > end ? end : made, 'revisao');
  }

  const habits = new Map(s.habits.map((h) => [h.id, { ...h, since: dayOf(h.createdAt) }]));
  const logs = new Map<Day, Map<string, number>>();
  for (const l of s.habitLogs) if (l.value > 0) { let m = logs.get(l.day); if (!m) logs.set(l.day, (m = new Map())); m.set(l.habitId, l.value); }
  for (const [day, vals] of logs) {
    const met = (id: string) => (vals.get(id) ?? 0) >= Math.max(1, habits.get(id)?.target ?? 1);
    for (const id of vals.keys()) if (met(id)) add(day, 'habito');
    // criar ou arquivar um hábito hoje não pode desfazer um dia completo do passado
    const wd = parse(day).getDay();
    const due = [...habits.values()].filter((h) => h.days.includes(wd) && (met(h.id) || (!h.archived && (h.since <= day || vals.has(h.id)))));
    if (due.length && due.every((h) => met(h.id))) add(day, 'dia-completo');
  }

  let steps = 0;
  for (const g of s.goals) {
    steps += g.milestones.filter((m) => m.done).length;
    if (g.status === 'concluida') add(dayOf(g.doneAt ?? g.updatedAt), 'meta');
  }

  const out: Gain[] = [];
  for (const [k, count] of counts) {
    const [day, origin] = k.split('/') as [Day, Origin];
    out.push({ day, origin, count, points: points(origin, count, Math.min(TASK_CAP, 20 * (counts.get(`${day}/urgente`) ?? 0))) });
  }
  if (steps) out.push({ origin: 'etapa', count: steps, points: steps * 25 });
  return out;
}
function points(o: Origin, n: number, urgent: number): number {
  switch (o) {
    case 'urgente': return urgent;
    case 'tarefa': return Math.min(TASK_CAP - urgent, n * 10);
    case 'foco': return Math.floor(n / 5);
    default: return n * { habito: 5, 'dia-completo': 10, diario: 5, etapa: 25, meta: 100, revisao: 30, agua: 3 }[o];
  }
}

export const sum = (g: Gain[]) => g.reduce((a, x) => a + x.points, 0);
/** Nunca mostra dívida: apagar registros antigos pode deixar o total abaixo do que já foi gasto. */
export const balance = (gains: Gain[], purchases: Purchase[]) => Math.max(0, sum(gains) - purchases.reduce((a, p) => a + p.cost, 0));

/** Dias ativos. Hoje ainda em branco não interrompe a sequência. */
export function streaks(gains: Gain[], today: Day) {
  const active = new Set<Day>(); for (const g of gains) if (g.day) active.add(g.day);
  let current = 0; for (let d = active.has(today) ? today : shiftDay(today, -1); active.has(d); d = shiftDay(d, -1)) current++;
  let best = 0, run = 0, prev = '';
  for (const d of [...active].sort()) { run = prev && shiftDay(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { active, current, best };
}

/* ---------- Níveis ---------- */
export const LEVELS = ['Primeira luz', 'Linha do horizonte', 'Brisa da terra', 'Estrela-d’alva', 'Vela içada', 'Rosa dos ventos', 'Maré cheia', 'Três Marias', 'Vento de través', 'Sol a pino', 'Mar aberto', 'Carta celeste', 'Farol aceso', 'Lua de março', 'Cruzeiro do Sul', 'Astrolábio', 'Travessia', 'Via Láctea', 'Noite sem nuvens', 'Norte verdadeiro'];
/** Total de sóis para chegar ao nível n: 0, 80, 200, 360, 560, 800… */
export const levelAt = (n: number) => 20 * (n - 1) * (n + 2);
export const levelName = (n: number) => LEVELS[Math.min(n, LEVELS.length) - 1];
export function levelOf(total: number) {
  let n = 1; while (levelAt(n + 1) <= total) n++;
  const from = levelAt(n), to = levelAt(n + 1);
  return { n, name: levelName(n), from, to, missing: to - total, progress: (total - from) / (to - from) };
}

/* ---------- Para as telas ---------- */
export function useSois() {
  const tasks = useCollection('tasks'), habits = useCollection('habits'), habitLogs = useCollection('habitLogs'), focus = useCollection('focus'), journal = useCollection('journal');
  const goals = useCollection('goals'), reviews = useCollection('reviews'), health = useCollection('health'), purchases = useCollection('purchases');
  const { waterGoalMl, weekStart } = useSettings(); const today = toDay(useNow());
  const gains = useMemo(() => earn({ tasks, habits, habitLogs, focus, journal, goals, reviews, health, waterGoalMl }, today), [tasks, habits, habitLogs, focus, journal, goals, reviews, health, waterGoalMl, today]);
  return useMemo(() => {
    const week = weekOf(today, weekStart); const total = sum(gains);
    return { today, week, gains, total, balance: balance(gains, purchases), level: levelOf(total), ...streaks(gains, today) };
  }, [gains, purchases, today, weekStart]);
}
export type Sois = ReturnType<typeof useSois>;
export const nf = (n: number) => n.toLocaleString('pt-BR');
