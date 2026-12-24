/** Regras de editar e excluir partes de uma série, sem perder o resto dela. */
import { diffDays, parse, shiftDay } from '@/lib/dates';
import { matches, nextAfter } from '@/lib/recurrence';
import { create, getDoc, remove, uid } from '@/lib/store';
import type { Base, CalEvent, Day, Recurrence } from '@/lib/types';

export type EventData = Omit<CalEvent, keyof Base>;
export type Scope = 'este' | 'proximos' | 'todos';
export interface Change { put: (EventData & { id: string })[]; del: string[] }

export const startDay = (e: { start: string }): Day => e.start.slice(0, 10);

/** Leva o evento para outro dia mantendo hora e duração. */
export function moveTo<T extends { start: string; end: string }>(e: T, day: Day): T {
  const n = diffDays(day, startDay(e));
  return n ? { ...e, start: day + e.start.slice(10), end: shiftDay(e.end.slice(0, 10), n) + e.end.slice(10) } : e;
}
/** Primeiro dia que a regra realmente marca (o início pode cair fora dos dias da semana escolhidos). */
export const firstMatch = (r: Recurrence, from: Day) => nextAfter(r, from, shiftDay(from, -1));
export const align = <T extends { start: string; end: string; recurrence?: Recurrence }>(e: T): T => (e.recurrence ? moveTo(e, firstMatch(e.recurrence, startDay(e)) ?? startDay(e)) : e);

/** Primeira ocorrência visível; undefined quando não sobrou nenhuma. */
export function firstDay(e: Pick<CalEvent, 'start' | 'recurrence' | 'exceptions'>): Day | undefined {
  if (!e.recurrence) return startDay(e);
  let d = firstMatch(e.recurrence, startDay(e));
  while (d && e.exceptions?.includes(d)) d = nextAfter(e.recurrence, startDay(e), d);
  return d;
}
const orNone = (l: Day[]) => (l.length ? [...new Set(l)].sort() : undefined);
/** Guarda a série cortada ou a remove se ficou sem ocorrência. */
const keep = (e: EventData & { id: string }): Change => (firstDay(e) ? { put: [e], del: [] } : { put: [], del: [e.id] });
const without = (e: CalEvent, day: Day) => keep({ ...e, exceptions: orNone([...(e.exceptions ?? []), day]) });
const before = (e: CalEvent, day: Day) => keep({ ...e, recurrence: { ...e.recurrence!, until: shiftDay(day, -1) }, exceptions: orNone((e.exceptions ?? []).filter((x) => x < day)) });
const merge = (...c: Change[]): Change => ({ put: c.flatMap((x) => x.put), del: c.flatMap((x) => x.del) });

const wd = (r: Recurrence, s: Day) => (r.byDay?.length ? r.byDay : [parse(s).getDay()]).slice().sort().join('');
export const sameRule = (a: Recurrence | undefined, b: Recurrence | undefined, start: Day) => (!a || !b ? a === b
  : a.freq === b.freq && a.interval === b.interval && a.until === b.until && (a.freq !== 'weekly' || wd(a, start) === wd(b, start)));

/** Quantos dias o padrão da série andou quando a ocorrência `from` foi para `to`. */
function drift(old: Recurrence, neu: Recurrence, from: Day, to: Day) {
  if (old.freq === 'weekly' && (old.byDay?.length ?? 0) > 1 && wd(old, from) === wd(neu, to)) return 0;
  const period = old.freq === 'daily' ? old.interval : old.freq === 'weekly' ? 7 * old.interval : 0;
  const n = diffDays(to, from); return period ? n % period : n;
}
function moveExceptions(list: Day[], n: number, r: Recurrence, start: Day) {
  const rule = { ...r, until: undefined };
  return list.flatMap((x) => { const y = shiftDay(x, n); return matches(rule, start, y) ? [y] : matches(rule, start, x) ? [x] : []; });
}

/** `form` traz as datas da ocorrência `day` já editadas. */
export function planSave(orig: CalEvent, day: Day, form: EventData, scope: Scope): Change {
  const { id } = orig;
  if (scope === 'este') return merge(without(orig, day), { put: [{ ...form, id: uid(), recurrence: undefined, exceptions: undefined }], del: [] });
  const rule = form.recurrence; const to = startDay(form);
  if (scope === 'proximos') {
    const cut = before(orig, day);
    if (!rule) return merge(cut, { put: [{ ...form, id: uid(), exceptions: undefined }], del: [] });
    let neu = align(form); let hidden: Day[] = [];
    // série no dia 31 cortada num mês curto: começa no 31 anterior, com os dias já passados escondidos, para não virar dia 28
    const o = orig.recurrence!; const dom = startDay(orig).slice(8);
    if (to === day && (rule.freq === 'monthly' || rule.freq === 'yearly') && rule.freq === o.freq && rule.interval === o.interval && dom !== day.slice(8)) {
      let a = startDay(orig);
      for (let d: Day | undefined = a; d && d < day; d = nextAfter({ ...o, until: undefined }, startDay(orig), d)) { if (d.slice(8) === dom) { a = d; hidden = []; } hidden.push(d); }
      neu = moveTo(form, a);
    }
    const rest = moveExceptions((orig.exceptions ?? []).filter((x) => x > day), drift(o, rule, day, to), rule, startDay(neu));
    return merge(cut, { put: [{ ...neu, id: uid(), exceptions: orNone([...hidden, ...rest]) }], del: [] });
  }
  if (!rule) return { put: [{ ...form, id, exceptions: undefined }], del: [] };
  // a série recomeça no primeiro dia, a partir do início antigo, cujo ritmo passa pelo dia editado
  const n = drift(orig.recurrence!, rule, day, to); const free = { ...rule, until: undefined };
  let s = shiftDay(startDay(orig), Math.min(0, Math.max(n, -31)));
  const target = firstMatch(free, to) ?? to;
  while (s < target && !(matches(free, s, s) && matches(free, s, target))) s = shiftDay(s, 1);
  return keep({ ...moveTo(form, s), id, exceptions: orNone(moveExceptions(orig.exceptions ?? [], n, rule, s)) });
}
export function planDelete(orig: CalEvent, day: Day, scope: Scope): Change {
  return scope === 'este' ? without(orig, day) : scope === 'proximos' ? before(orig, day) : { put: [], del: [orig.id] };
}
/** Grava tudo e devolve o desfazer completo. */
export function applyChange(c: Change): () => void {
  const olds = c.put.map((p) => ({ id: p.id, old: getDoc('events', p.id) }));
  const back = c.del.length ? remove('events', c.del) : undefined;
  c.put.forEach((p) => create('events', p));
  return () => { back?.(); for (const { id, old } of olds) if (old) create('events', old); else remove('events', id); };
}
