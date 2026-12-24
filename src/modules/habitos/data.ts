import { useMemo } from 'react';
import { toDay } from '@/lib/dates';
import { create, getAll, getDoc, remove, update, useCollection } from '@/lib/store';
import { setHabit } from '@/lib/actions';
import { go } from '@/lib/router';
import { toast } from '@/ui';
import type { Day, Habit, HabitLog } from '@/lib/types';
import { habitStats, type DayValues, type Stats } from './streak';

export type Draft = Pick<Habit, 'name' | 'emoji' | 'tone' | 'days' | 'target' | 'unit' | 'time'>;
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const NONE: DayValues = new Map();

export const IDEAS: Draft[] = [
  { name: 'Beber água', emoji: '💧', tone: 'ceu', days: EVERY_DAY, target: 8, unit: 'copos' },
  { name: 'Ler 20 minutos', emoji: '📖', tone: 'uva', days: EVERY_DAY, target: 1 },
  { name: 'Caminhar', emoji: '🚶', tone: 'folha', days: [1, 3, 5], target: 1 },
  { name: 'Meditar', emoji: '🧘', tone: 'anil', days: EVERY_DAY, target: 1 },
  { name: 'Arrumar a cama', emoji: '🛏️', tone: 'coral', days: EVERY_DAY, target: 1 },
  { name: 'Comer frutas', emoji: '🍎', tone: 'rosa', days: EVERY_DAY, target: 2, unit: 'porções' },
  { name: 'Estudar', emoji: '✏️', tone: 'sol', days: [1, 2, 3, 4, 5], target: 1 },
  { name: 'Dormir antes das 23h', emoji: '🌙', tone: 'pedra', days: EVERY_DAY, target: 1 },
];

export function useHabits() {
  const all = useCollection('habits');
  return useMemo(() => { const s = [...all].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt); return { active: s.filter((h) => !h.archived), archived: s.filter((h) => h.archived) }; }, [all]);
}
function group(logs: HabitLog[]) {
  const m = new Map<string, Map<Day, number>>();
  for (const l of logs) { let v = m.get(l.habitId); if (!v) m.set(l.habitId, (v = new Map())); v.set(l.day, l.value); }
  return m;
}
export function useValues(): (id: string) => DayValues {
  const logs = useCollection('habitLogs');
  return useMemo(() => { const m = group(logs); return (id) => m.get(id) ?? NONE; }, [logs]);
}
export const statsOf = (h: Habit, v: DayValues, today: Day): Stats => habitStats(h, v, today, toDay(new Date(h.createdAt)));

/** Lê o valor na hora do toque: toques seguidos rápidos não se perdem. */
const now = (h: Habit, day: Day) => getDoc('habitLogs', `${h.id}:${day}`)?.value ?? 0;
export function bump(h: Habit, day: Day, by: number) { const v = now(h, day) + by; if (by > 0) navigator.vibrate?.(v === h.target ? [12, 40, 20] : 8); setHabit(h.id, day, v); }
export const flip = (h: Habit, day: Day) => setHabit(h.id, day, now(h, day) >= h.target ? 0 : h.target);

export function addHabit(d: Draft): Habit { return create('habits', { ...d, order: Math.max(0, ...getAll('habits').map((h) => h.order)) + 1 }); }
export function addIdea(d: Draft) { const h = addHabit(d); toast(`${h.name} adicionado`, { label: 'Desfazer', run: () => { remove('habits', h.id); } }); }
export function archive(h: Habit, archived: boolean) {
  update('habits', h.id, { archived });
  toast(archived ? 'Hábito arquivado' : 'Hábito de volta à lista', { label: 'Desfazer', run: () => update('habits', h.id, { archived: !archived }) });
}
export function erase(h: Habit) {
  const logs = remove('habitLogs', getAll('habitLogs').filter((l) => l.habitId === h.id).map((l) => l.id)); const habit = remove('habits', h.id);
  go('habitos', true);
  toast('Hábito excluído', { label: 'Desfazer', run: () => { habit(); logs(); } });
}

const SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export function describeDays(days: number[]) {
  const k = [...days].sort().join('');
  return k === '0123456' ? 'Todo dia' : k === '12345' ? 'Dias úteis' : k === '06' ? 'Fim de semana' : [...days].sort().map((d) => SHORT[d]).join(', ');
}
export const streakText = (h: Habit, n: number) => h.days.length === 7 ? `${n} ${n === 1 ? 'dia' : 'dias seguidos'}` : `${n} ${n === 1 ? 'vez' : 'vezes seguidas'}`;
/** 'feito', '3 de 8 copos', 'não feito' */
export function valueText(h: Habit, v: number) { return h.target > 1 ? `${v} de ${h.target}${h.unit ? ` ${h.unit}` : ''}` : v >= h.target ? 'feito' : 'não feito'; }
