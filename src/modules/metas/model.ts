import { diffDays, fmt, parse, plural, shiftDay, today, toDay } from '@/lib/dates';
import { newTask } from '@/lib/actions';
import { getDoc, remove, uid, update } from '@/lib/store';
import type { Day, Goal, Habit, HabitLog, Milestone, Tone } from '@/lib/types';
import { openTask } from '@/app/overlay';
import { go } from '@/lib/router';
import { toast } from '@/ui';

export type Area = Goal['area'];
export const AREAS: { id: Area; label: string; tone: Tone }[] = [
  { id: 'saude', label: 'Saúde', tone: 'folha' }, { id: 'carreira', label: 'Carreira', tone: 'anil' },
  { id: 'financas', label: 'Finanças', tone: 'ceu' }, { id: 'relacoes', label: 'Relações', tone: 'rosa' },
  { id: 'aprendizado', label: 'Aprendizado', tone: 'uva' }, { id: 'lazer', label: 'Lazer', tone: 'coral' },
  { id: 'casa', label: 'Casa', tone: 'sol' }, { id: 'outro', label: 'Outra', tone: 'pedra' },
];
export const areaOf = (a: Area) => AREAS.find((x) => x.id === a) ?? AREAS[7];

/** Etapa com o dia em que foi feita (campo extra, gravado junto da meta). */
export type Step = Milestone & { doneOn?: Day };
export type Draft = Pick<Goal, 'title' | 'why' | 'area' | 'tone' | 'deadline' | 'current' | 'target' | 'unit' | 'habitIds'> & { milestones: Step[] };
export const newStep = (text: string): Step => ({ id: uid(), text, done: false });
export const blankDraft = (): Draft => ({ title: '', why: '', area: 'saude', tone: 'folha', milestones: [], habitIds: [] });

/* ---------- Números ---------- */
export const plain = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
export const amount = (n: number, unit?: string) => /^(reais|r\$)$/i.test(unit ?? '') ? `R$ ${Number.isInteger(n) ? plain(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${plain(n)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`;
/** '7.200,50' → 7200.5; '1.5' → 1.5; vazio → undefined */
export function parseNum(s: string): number | undefined {
  const t = s.replace(/[^\d.,]/g, ''); if (!/\d/.test(t)) return;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
  return Number.isFinite(n) ? n : undefined;
}
/** Passo dos botões de mais e menos, proporcional ao tamanho da meta. */
export const bump = (target: number) => [1000, 500, 100, 50, 10, 5, 1].find((v) => v <= target / 50) ?? (target >= 5 ? 1 : 0.5);

/* ---------- Progresso e ritmo ---------- */
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const hasNumber = (g: Pick<Goal, 'target'>) => !!g.target && g.target > 0;
/** Etapas e número valem metade cada quando a meta tem os dois. */
export function progressOf(g: Pick<Draft, 'milestones' | 'current' | 'target'>) {
  const done = g.milestones.filter((m) => m.done).length;
  const steps = g.milestones.length ? done / g.milestones.length : undefined;
  const number = hasNumber(g) ? clamp((g.current ?? 0) / g.target!) : undefined;
  const parts = [steps, number].filter((v): v is number => v != null);
  return { steps, number, done, total: parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0 };
}
export const pct = (v: number) => (v >= 1 ? 100 : Math.min(99, Math.round(v * 100)));

export interface Pace { state: 'concluida' | 'pausada' | 'topo' | 'vencida' | 'atrasada' | 'ritmo' | 'adiantada' | 'livre'; label: string; expected?: number }
export function paceOf(g: Goal, T: Day): Pace {
  if (g.status === 'concluida') return { state: 'concluida', label: 'Concluída' };
  if (g.status === 'pausada') return { state: 'pausada', label: 'Pausada' };
  const p = progressOf(g).total;
  if (p >= 1) return { state: 'topo', label: 'No topo' };
  if (!g.deadline) return { state: 'livre', label: 'Sem prazo' };
  if (g.deadline < T) return { state: 'vencida', label: 'Prazo vencido', expected: 1 };
  const start = toDay(new Date(g.createdAt)); const span = diffDays(g.deadline, start);
  const expected = span <= 0 ? 0 : clamp(diffDays(T, start) / span);
  if (p < expected - 0.08) return { state: 'atrasada', label: 'Atrasada', expected };
  return p > expected + 0.2 ? { state: 'adiantada', label: 'Adiantada', expected } : { state: 'ritmo', label: 'No ritmo', expected };
}
export function deadlineText(g: Goal, T: Day): string {
  if (g.status === 'concluida') return g.doneAt ? longDay(toDay(new Date(g.doneAt))) : '';
  if (!g.deadline) return 'Sem prazo';
  const n = diffDays(g.deadline, T);
  return n < 0 ? `Venceu há ${plural(-n, 'dia', 'dias')}` : n === 0 ? 'Termina hoje' : n === 1 ? 'Falta 1 dia' : `Faltam ${n} dias`;
}
export const longDay = (d: Day) => fmt(d, parse(d).getFullYear() === new Date().getFullYear() ? "d 'de' MMMM" : "d 'de' MMMM 'de' yyyy");
/** Frase que explica o ritmo e o que falta. */
export function paceDetail(g: Goal, T: Day): string {
  const pace = paceOf(g, T); const p = progressOf(g);
  if (pace.state === 'concluida') return 'Você fez o caminho inteiro.';
  if (pace.state === 'pausada') return 'O ritmo volta a contar quando você retomar.';
  if (pace.state === 'topo') return 'Tudo feito. Falta só concluir a meta.';
  if (pace.state === 'vencida') return `O prazo era ${longDay(g.deadline!)}. Escolha uma nova data ou conclua do jeito que está.`;
  if (pace.state === 'livre') return 'Com uma data de chegada, o Norte mostra se você está no ritmo.';
  const used = Math.round(pace.expected! * 100); const days = Math.max(1, diffDays(g.deadline!, T));
  const lead = used ? `${used}% do prazo passou e você fez ${pct(p.total)}%.` : p.total ? `O prazo acabou de começar e você já está em ${pct(p.total)}%.` : 'O prazo acabou de começar.';
  if (p.number != null && p.number < 1) {
    const left = g.target! - (g.current ?? 0);
    return `${lead} ${days >= 14 ? `Para chegar a tempo, faça ${amount(Math.max(0.1, Math.round((left / days) * 70) / 10), g.unit)} por semana.` : `Falta: ${amount(left, g.unit)}.`}`;
  }
  const open = g.milestones.length - p.done; return open ? `${lead} ${open === 1 ? 'Falta 1 etapa.' : `Faltam ${open} etapas.`}` : lead;
}
const URGENCY: Record<Pace['state'], number> = { topo: 0, vencida: 1, atrasada: 2, ritmo: 3, adiantada: 3, livre: 4, pausada: 5, concluida: 6 };
export const sortGoals = (list: Goal[], T: Day) => list.map((g) => ({ g, u: URGENCY[paceOf(g, T).state] }))
  .sort((a, b) => a.u - b.u || (b.g.doneAt ?? 0) - (a.g.doneAt ?? 0) || (a.g.deadline ?? '9').localeCompare(b.g.deadline ?? '9')).map((x) => x.g);

/* ---------- Constância dos hábitos ---------- */
export interface Constancy { days: { day: Day; state: 'feito' | 'faltou' | 'folga' | 'hoje' }[]; done: number; due: number }
export function constancy(h: Habit, logs: HabitLog[], T: Day): Constancy {
  const mine = logs.filter((l) => l.habitId === h.id && l.value > 0);
  const ok = new Set(mine.filter((l) => l.value >= h.target).map((l) => l.day));
  // dias antes de o hábito existir não contam como falta
  const since = mine.reduce((m, l) => (l.day < m ? l.day : m), toDay(new Date(h.createdAt)));
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = shiftDay(T, i - 29);
    return { day, state: ok.has(day) ? 'feito' as const : day < since || !h.days.includes(parse(day).getDay()) ? 'folga' as const : day === T ? 'hoje' as const : 'faltou' as const };
  });
  // só dias previstos entram na conta; treino extra pinta a faixa, mas não infla o placar
  const done = days.filter((d) => d.state === 'feito' && h.days.includes(parse(d.day).getDay())).length;
  return { days, done, due: done + days.filter((d) => d.state === 'faltou').length };
}

/* ---------- Ações ---------- */
export const setSteps = (id: string, f: (s: Step[]) => Step[]) => update('goals', id, (g) => ({ milestones: f(g.milestones) }));
export const toggleStep = (goalId: string, stepId: string) => setSteps(goalId, (l) => l.map((s) => (s.id === stepId ? { ...s, done: !s.done, doneOn: s.done ? undefined : today() } : s)));
export function removeStep(goalId: string, step: Step) {
  const at = getDoc('goals', goalId)?.milestones.findIndex((s) => s.id === step.id) ?? 0;
  setSteps(goalId, (l) => l.filter((s) => s.id !== step.id));
  toast('Etapa excluída', { label: 'Desfazer', run: () => setSteps(goalId, (l) => [...l.slice(0, at), step, ...l.slice(at)]) });
}
export const stepTaskId = (goalId: string, stepId: string) => `meta-${goalId}-${stepId}`;
export function stepToTask(g: Goal, s: Step) {
  const id = stepTaskId(g.id, s.id);
  if (!getDoc('tasks', id)) newTask({ id, title: s.text, due: s.due, notes: `Etapa da meta "${g.title}"`, tags: ['meta'] });
  toast('Tarefa criada', { label: 'Abrir', run: () => openTask({ id }) });
}
export function removeGoal(g: Goal) {
  const undo = remove('goals', g.id); toast('Meta excluída', { label: 'Desfazer', run: undo }); go('metas', true);
}
export function setPaused(g: Goal, paused: boolean) {
  update('goals', g.id, { status: paused ? 'pausada' : 'ativa' }); toast(paused ? 'Meta pausada' : 'Meta retomada');
}
export const reopen = (g: Goal) => { update('goals', g.id, { status: 'ativa', doneAt: undefined }); toast('Meta reaberta'); };
