/** Estado do formulário de compromisso e a conversão de ida e volta para o modelo. */
import { addHours, addMinutes, differenceInMinutes, format, startOfHour } from 'date-fns';
import { cap, diffDays, fmt, fmtMin, parse, plural, shiftDay, today } from '@/lib/dates';
import { describeRecurrence } from '@/lib/recurrence';
import type { CalEvent, Day, Recurrence, Tone } from '@/lib/types';
import { firstMatch, moveTo, type EventData } from './editorSeries';

export interface Form {
  title: string; kind: CalEvent['kind']; tone: Tone; allDay: boolean;
  sd: Day; st: string; ed: Day; et: string;
  rec?: Recurrence; reminders: number[]; location: string; link: string; notes: string; personIds: string[];
}
export const KIND_TONE: Record<CalEvent['kind'], Tone> = { evento: 'anil', reuniao: 'uva', consulta: 'coral', aula: 'ceu', treino: 'folha', viagem: 'sol', outro: 'pedra' };

const at = (d: Date) => ({ d: format(d, 'yyyy-MM-dd'), t: format(d, 'HH:mm') });
/** Fim = início + 1h, usado quando não há fim válido. */
export const anHourAfter = (sd: Day, st: string) => { const e = at(addMinutes(parse(`${sd}T${st}`), 60)); return { ed: e.d, et: e.t }; };
export const nextHour = () => at(addHours(startOfHour(new Date()), 1));

export function toForm(e: Partial<CalEvent>, day?: Day): Form {
  const next = nextHour();
  let sd = e.start?.slice(0, 10) || (e.allDay ? today() : next.d); let st = e.start?.slice(11, 16) || next.t;
  let { ed, et } = e.end ? { ed: e.end.slice(0, 10), et: e.end.slice(11, 16) || st } : e.allDay ? { ed: sd, et: '23:59' } : anHourAfter(sd, st);
  if (day && e.recurrence) { const m = moveTo({ start: `${sd}T${st}`, end: `${ed}T${et}` }, day); sd = day; ed = m.end.slice(0, 10); }
  const wd = parse(sd).getDay();
  const rec = e.recurrence?.freq === 'weekly' && !e.recurrence.byDay?.length ? { ...e.recurrence, byDay: [wd] } : e.recurrence;
  const kind = e.kind ?? 'evento';
  return { title: e.title ?? '', kind, tone: e.tone ?? KIND_TONE[kind], allDay: !!e.allDay, sd, st, ed, et, rec, reminders: e.reminders ?? (e.id ? [] : e.allDay ? [1440] : [15]), location: e.location ?? '', link: e.link ?? '', notes: e.notes ?? '', personIds: e.personIds ?? [] };
}
export const safeLink = (s: string): string | undefined => { const t = s.trim(); if (!t) return; const u = /^[a-z][\w+.-]*:/i.test(t) && !/^[\w.-]+:\d/.test(t) ? t : `https://${t}`; return /^https?:\/\/\S+$/i.test(u) ? u : undefined; };
export const mapLink = (s: string) => (/^https?:\/\//i.test(s.trim()) ? s.trim() : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.trim())}`);

export function toEvent(f: Form): EventData {
  return {
    title: f.title.trim(), kind: f.kind, tone: f.tone, allDay: f.allDay,
    start: `${f.sd}T${f.allDay ? '00:00' : f.st}`, end: `${f.ed}T${f.allDay ? '23:59' : f.et}`,
    recurrence: f.rec && { ...f.rec, interval: Math.max(1, f.rec.interval) }, reminders: f.reminders.length ? [...f.reminders].sort((a, b) => a - b) : undefined,
    location: f.location.trim() || undefined, link: safeLink(f.link), notes: f.notes.trim() || undefined, personIds: f.personIds.length ? f.personIds : undefined,
  };
}

/** Mudar o início leva o fim junto, com a mesma duração; na repetição semanal, troca também o dia da semana. */
export function setStart(f: Form, sd: Day, st: string): Form {
  const n: Form = { ...f, sd, st };
  if (!sd || !st || !f.sd || !f.st) return n.sd && n.st && n.ed && !(`${n.ed}T${n.et}` > `${n.sd}T${n.st}`) ? { ...n, ...(f.allDay ? { ed: sd } : anHourAfter(sd, st)) } : n;
  if (f.allDay) n.ed = shiftDay(f.ed || f.sd, diffDays(sd, f.sd));
  else if (f.ed && f.et) {
    const min = differenceInMinutes(parse(`${f.ed}T${f.et}`), parse(`${f.sd}T${f.st}`));
    if (min >= 0) { const e = at(addMinutes(parse(`${sd}T${st}`), min)); n.ed = e.d; n.et = e.t; }
  }
  const a = parse(f.sd).getDay(); const b = parse(sd).getDay();
  if (f.rec?.freq === 'weekly' && a !== b && f.rec.byDay?.includes(a) && !f.rec.byDay.includes(b)) n.rec = { ...f.rec, byDay: [...f.rec.byDay.filter((x) => x !== a), b].sort() };
  return n;
}
export function setAllDay(f: Form, allDay: boolean): Form {
  if (allDay) return { ...f, allDay, ed: !f.allDay && f.et === '00:00' && f.ed > f.sd ? shiftDay(f.ed, -1) : f.ed, reminders: f.reminders.join() === '15' ? [1440] : f.reminders };
  const st = f.st === '00:00' && f.et === '23:59' ? nextHour().t : f.st || nextHour().t; const n: Form = { ...f, allDay, st, reminders: f.reminders.join() === '1440' ? [15] : f.reminders };
  return f.sd && (f.et === '23:59' || !(`${f.ed}T${f.et}` > `${f.sd}T${st}`)) ? { ...n, ...(f.ed > f.sd ? { et: '18:00' } : anHourAfter(f.sd, st)) } : n;
}

export interface Errors { title?: string; start?: string; end?: string; until?: string; link?: string }
export function check(f: Form, zeroOk: boolean): Errors {
  const e: Errors = {};
  if (!f.title.trim()) e.title = 'Dê um nome ao compromisso.';
  if (!f.sd || (!f.allDay && !f.st)) e.start = 'Preencha quando começa.';
  if (!f.ed || (!f.allDay && !f.et)) e.end = 'Preencha quando termina.';
  else if (!e.start) { const a = f.allDay ? f.sd : `${f.sd}T${f.st}`; const b = f.allDay ? f.ed : `${f.ed}T${f.et}`; if (b < a || (b === a && !f.allDay && !zeroOk)) e.end = 'O fim precisa ser depois do início.'; }
  if (f.rec && !e.start) { if (f.rec.until === '') e.until = 'Escolha até quando repete.'; else if (!firstMatch(f.rec, f.sd)) e.until = 'A repetição acaba antes de começar.'; }
  if (f.link.trim() && !safeLink(f.link)) e.link = 'Confira o endereço do link.';
  return e;
}

const dayText = (d: Day) => fmt(d, d.slice(0, 4) === today().slice(0, 4) ? "EEE, d 'de' MMM" : "EEE, d 'de' MMM 'de' yyyy").replace(/\./g, '');
/** 'Quinta, 24 de dezembro' + 'Das 15:00 às 16:00, 1h' */
export function summary(f: Form): { when: string; hours: string; repeat?: string } | null {
  if (!f.sd || !f.ed || (!f.allDay && (!f.st || !f.et))) return null;
  const same = f.sd === f.ed; const long = cap(fmt(f.sd, f.sd.slice(0, 4) === today().slice(0, 4) ? "EEEE, d 'de' MMMM" : "EEEE, d 'de' MMMM 'de' yyyy").replace('-feira', ''));
  const min = f.allDay ? 0 : differenceInMinutes(parse(`${f.ed}T${f.et}`), parse(`${f.sd}T${f.st}`));
  const rec = f.rec && describeRecurrence({ ...f.rec, interval: Math.max(1, f.rec.interval) }) + (f.rec.until ? `, até ${dayText(f.rec.until)}` : '');
  if (f.allDay) return { when: same ? long : `${cap(dayText(f.sd))} a ${dayText(f.ed)}`, hours: same || f.ed < f.sd ? 'Dia inteiro' : plural(diffDays(f.ed, f.sd) + 1, 'dia', 'dias'), repeat: rec };
  const nextDay = diffDays(f.ed, f.sd) === 1 && min < 1440;
  return { when: same || nextDay ? long : `${cap(dayText(f.sd))} a ${dayText(f.ed)}`, hours: `Das ${f.st} às ${f.et}${nextDay ? ' do dia seguinte' : ''}${min > 0 && min < 1440 ? `, ${fmtMin(min)}` : ''}`, repeat: rec };
}
