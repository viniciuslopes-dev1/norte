/** Regras do módulo: gravação por dia, doses e textos de medida. */
import { diffDays, fmt, fmtMin, parse, shiftDay, toDay } from '@/lib/dates';
import { create, getDoc, remove, update } from '@/lib/store';
import type { Day, HealthDay, Med, MedLog } from '@/lib/types';

type Patch = Partial<Pick<HealthDay, 'waterMl' | 'sleepH' | 'weightKg' | 'moveMin' | 'notes'>>;
/** Grava só os campos informados e preserva o resto do dia. */
export function saveDay(day: Day, patch: Patch) {
  if (getDoc('health', day)) update('health', day, patch); else create('health', { id: day, day, ...patch });
}
/** Grava e devolve o desfazer só dos campos mexidos. */
export function saveWithUndo(day: Day, patch: Patch) {
  const old = getDoc('health', day);
  const before = Object.fromEntries(Object.keys(patch).map((k) => [k, old?.[k as keyof Patch]])) as Patch;
  saveDay(day, patch); return () => saveDay(day, before);
}

/* Água: o registro guarda só o total, então os passos ficam na memória para poder desfazer um a um. */
const steps = new Map<Day, number[]>();
export const lastStep = (day: Day) => steps.get(day)?.at(-1);
const shiftWater = (day: Day, delta: number) => saveDay(day, { waterMl: Math.max(0, (getDoc('health', day)?.waterMl ?? 0) + delta) || undefined });
export function changeWater(day: Day, delta: number) {
  if (!delta) return;
  steps.set(day, [...(steps.get(day) ?? []), delta]); shiftWater(day, delta);
}
export function undoWater(day: Day) {
  const list = steps.get(day); const last = list?.at(-1); if (!last) return;
  steps.set(day, list!.slice(0, -1)); shiftWater(day, -last);
}

/* Medidas em texto */
export const dec = (n: number, max = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: max });
export const litros = (ml: number) => (ml < 1000 ? `${Math.round(ml)} ml` : `${dec(ml / 1000, 2)} L`);
export const horas = (h: number) => { const m = Math.round(h * 60); return m % 60 || !m ? fmtMin(m) : `${m / 60} h`; };
export const quilos = (k: number) => `${dec(k)} kg`;
/** '78,4' ou '78.4' → 78.4; vazio ou inválido → NaN */
export const num = (s: string) => (s.trim() ? Number(s.trim().replace(',', '.')) : NaN);
export const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Horas entre deitar e acordar, atravessando a meia-noite. */
export const sleepBetween = (bed: string, wake: string) => ((minutes(wake) - minutes(bed) + 1440) % 1440) / 60;

/* Remédios */
export interface Dose { key: string; med: Med; time: string; taken: boolean; /** hora anterior ao cadastro, no próprio dia: não é atraso */ early: boolean }
export type LogsByMed = Map<string, MedLog[]>;
export function groupLogs(logs: MedLog[]): LogsByMed {
  const m: LogsByMed = new Map();
  for (const l of logs) { const a = m.get(l.medId); if (a) a.push(l); else m.set(l.medId, [l]); }
  return m;
}
function dosesOf(med: Med, day: Day, today: Day, logs: MedLog[]): Dose[] {
  const taken = new Set(logs.filter((l) => l.day === day).map((l) => l.time));
  const born = new Date(med.createdAt); const bornAt = day === toDay(born) ? fmt(born, 'HH:mm') : '';
  const due = day >= toDay(born) && (!med.until || day <= med.until) && med.days.includes(parse(day).getDay())
    // encerrado: some de hoje em diante, mas os dias que já passaram continuam contando a história
    && (med.active || (!!med.until && day < today));
  return [...new Set([...(due ? med.times : []), ...taken])].map((time) => ({ key: `${med.id}:${day}:${time}`, med, time, taken: taken.has(time), early: !taken.has(time) && time < bornAt }));
}
export const dosesOn = (meds: Med[], logs: LogsByMed, day: Day, today: Day): Dose[] =>
  meds.flatMap((m) => dosesOf(m, day, today, logs.get(m.id) ?? [])).sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
/** Últimos 7 dias. Doses de hoje que ainda não chegaram na hora ficam de fora da conta. */
export function adherence(med: Med, logs: LogsByMed, today: Day, now: string) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)).map((day) => {
    const d = dosesOf(med, day, today, logs.get(med.id) ?? []).filter((x) => x.taken || (!x.early && (day < today || x.time <= now)));
    return { day, total: d.length, taken: d.filter((x) => x.taken).length };
  });
  return { days, total: days.reduce((s, d) => s + d.total, 0), taken: days.reduce((s, d) => s + d.taken, 0) };
}
export function toggleDose(d: Dose, day: Day) {
  if (d.taken) remove('medLogs', d.key); else create('medLogs', { id: d.key, medId: d.med.id, day, time: d.time });
}
export const isOver = (m: Med, today: Day) => !m.active || (!!m.until && diffDays(m.until, today) < 0);
