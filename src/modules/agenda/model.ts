/** Modelo comum às visões: tudo vira `Entry`, com dias de início e fim e, se tiver, horário. */
import { addMonths, endOfMonth, startOfMonth } from 'date-fns';
import { useMemo } from 'react';
import { diffDays, fmt, parse, shiftDay, toDay, today, weekOf } from '@/lib/dates';
import { useDayItems, type DayItem } from '@/lib/dayItems';
import { occurrences } from '@/lib/recurrence';
import { go } from '@/lib/router';
import { getDoc, useCollection } from '@/lib/store';
import type { Day, DateTime, Tone } from '@/lib/types';
import { openEvent, openTask } from '@/app/overlay';

export type Kind = DayItem['kind'];
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'evento', label: 'Compromissos' }, { id: 'tarefa', label: 'Tarefas com prazo' }, { id: 'aniversario', label: 'Aniversários' },
  { id: 'conta', label: 'Contas a pagar' }, { id: 'documento', label: 'Documentos que vencem' }, { id: 'casa', label: 'Cuidados da casa' },
];
export interface Entry {
  key: string; kind: Kind; title: string; tone: Tone; detail?: string; done?: boolean; refId: string; route: string;
  /** primeiro e último dia que ocupa */
  from: Day; to: Day;
  start: DateTime; end: DateTime;
  /** entra na grade de horas; senão, na faixa de dia inteiro */
  timed: boolean;
  /** dia da ocorrência, só em série */
  occ?: Day;
}

export const minOf = (dt: DateTime) => +dt.slice(11, 13) * 60 + +dt.slice(14, 16);
export const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** Soma minutos no relógio de parede. */
export const at = (day: Day, min: number): DateTime => `${shiftDay(day, Math.floor(min / 1440))}T${hhmm(((min % 1440) + 1440) % 1440)}`;
export const duration = (a: DateTime, b: DateTime) => diffDays(b.slice(0, 10), a.slice(0, 10)) * 1440 + minOf(b) - minOf(a);
export const timeLabel = (e: Entry, day: Day) => !e.timed ? 'Dia todo' : e.from === day ? e.start.slice(11) : `até ${e.end.slice(11)}`;

export function useEntries(from: Day, to: Day, hidden: Kind[]): Entry[] {
  const events = useCollection('events'); const items = useDayItems(from, to);
  return useMemo(() => {
    const out: Entry[] = hidden.includes('evento') ? [] : occurrences(events, from, to).map(({ event: e, day, start, end, key }) => {
      const last = end.slice(0, 10);
      return {
        key, kind: 'evento', title: e.title || 'Sem título', tone: e.tone, detail: e.location, refId: e.id, route: `agenda/${e.id}`,
        from: day, to: !e.allDay && last > day && end.endsWith('T00:00') ? shiftDay(last, -1) : last, start, end,
        timed: !e.allDay && duration(start, end) < 1440, occ: e.recurrence ? day : undefined,
      };
    });
    for (const i of items) if (i.kind !== 'evento' && !hidden.includes(i.kind)) {
      const start = `${i.day}T${i.time ?? '00:00'}`;
      const est = i.kind === 'tarefa' ? getDoc('tasks', i.refId)?.estimateMin || 30 : 30;
      out.push({ ...i, from: i.day, to: i.day, start, end: i.time ? at(i.day, Math.min(1440, minOf(start) + est)) : `${i.day}T23:59`, timed: !!i.time });
    }
    return out.sort((a, b) => Number(a.timed) - Number(b.timed) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  }, [events, items, from, to, hidden]);
}
export const onDay = (list: Entry[], day: Day) => list.filter((e) => e.from <= day && e.to >= day);

export function openEntry(e: Entry) {
  if (e.kind === 'evento') openEvent({ id: e.refId, day: e.occ });
  else if (e.kind === 'tarefa') openTask({ id: e.refId });
  else go(e.route);
}
export function createAt(day: Day, min?: number, end?: number) {
  const h = new Date().getHours(); const s = min ?? (day === today() && h < 22 ? (h + 1) * 60 : 540);
  openEvent({ defaults: { start: at(day, s), end: at(day, end ?? s + 60) } });
}
export const createAllDay = (day: Day) => openEvent({ defaults: { start: `${day}T00:00`, end: `${day}T23:59`, allDay: true } });

/* ---- Posições ---- */
export interface Seg { e: Entry; s: number; f: number; col: number; cols: number }
/** Blocos de um dia, com os sobrepostos lado a lado. `gap` = menor duração que ocupa espaço visual. */
export function layoutDay(list: Entry[], day: Day, gap = 25): Seg[] {
  const segs: Seg[] = list.filter((e) => e.timed && e.from <= day && e.to >= day)
    .map((e) => ({ e, s: e.from === day ? minOf(e.start) : 0, f: e.end.slice(0, 10) > day ? 1440 : minOf(e.end), col: 0, cols: 1 }))
    .sort((a, b) => a.s - b.s || b.f - a.f);
  let group: Seg[] = [], ends: number[] = [];
  const close = () => { group.forEach((g) => { g.cols = ends.length; }); group = []; ends = []; };
  for (const x of segs) {
    if (group.length && ends.every((f) => f <= x.s)) close();
    const free = ends.findIndex((f) => f <= x.s); x.col = free < 0 ? ends.length : free;
    ends[x.col] = Math.max(x.f, x.s + gap); group.push(x);
  }
  close(); return segs;
}
export interface Bar { e: Entry; a: number; b: number; lane: number }
/** Encaixa itens em faixas horizontais ao longo dos dias; os longos primeiro. */
export function packBars(list: Entry[], days: Day[]): Bar[] {
  const first = days[0], last = days[days.length - 1]; const lanes: boolean[][] = [];
  return list.filter((e) => e.from <= last && e.to >= first)
    .map((e) => ({ e, a: e.from < first ? 0 : days.indexOf(e.from), b: e.to > last ? days.length - 1 : days.indexOf(e.to), lane: 0 }))
    .sort((x, y) => (y.b - y.a) - (x.b - x.a) || Number(!!x.e.done) - Number(!!y.e.done) || Number(x.e.timed) - Number(y.e.timed) || x.e.start.localeCompare(y.e.start))
    .map((x) => {
      while ((lanes[x.lane] ??= []).slice(x.a, x.b + 1).some(Boolean)) x.lane++;
      for (let i = x.a; i <= x.b; i++) lanes[x.lane][i] = true;
      return x;
    });
}
/** Trechos ocupados do dia, já unidos onde se sobrepõem. */
export function busy(segs: Seg[]): [number, number][] {
  const out: [number, number][] = [];
  for (const { s, f } of segs) { const l = out[out.length - 1]; if (l && s <= l[1]) l[1] = Math.max(l[1], f); else out.push([s, f]); }
  return out;
}

/* ---- Períodos ---- */
export type ViewId = 'mes' | 'semana' | 'dia' | 'lista';
export function monthGrid(day: Day, weekStart: 0 | 1): Day[][] {
  const end = toDay(endOfMonth(parse(day))); const rows: Day[][] = [];
  for (let d = weekOf(toDay(startOfMonth(parse(day))), weekStart)[0]; d <= end; d = shiftDay(d, 7)) rows.push(weekOf(d, weekStart));
  return rows;
}
export function step(view: ViewId, day: Day, dir: 1 | -1, wide: boolean): Day {
  if (view === 'dia') return shiftDay(day, dir);
  if (view === 'semana') return shiftDay(day, dir * (wide ? 7 : 3));
  const m = toDay(startOfMonth(addMonths(parse(day), dir)));
  return m.slice(0, 7) === today().slice(0, 7) ? today() : m;
}
export function periodTitle(view: ViewId, days: Day[], wide: boolean): string {
  const a = days[0], b = days[days.length - 1];
  if (view === 'dia') return fmt(a, wide ? "EEEE, d 'de' MMMM" : "d 'de' MMMM");
  if (view === 'semana') return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} a ${fmt(b, wide ? "d 'de' MMMM" : "d 'de' MMM")}` : `${fmt(a, wide ? "d 'de' MMM" : 'd MMM')} a ${fmt(b, wide ? "d 'de' MMM" : 'd MMM')}`;
  return fmt(a, 'MMMM');
}
