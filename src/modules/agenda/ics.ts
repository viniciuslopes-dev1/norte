/** Agenda em .ics (RFC 5545): exporta com hora flutuante e importa arquivos do Google e da Apple. */
import { addMinutes, differenceInMinutes, format, isValid } from 'date-fns';
import { diffDays, parse, shiftDay } from '@/lib/dates';
import { nextAfter } from '@/lib/recurrence';
import { TONES, type CalEvent, type Day, type Recurrence, type Tone } from '@/lib/types';
import { safeLink } from './editorForm';
import { align, firstDay, firstMatch, startDay } from './editorSeries';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const KINDS: CalEvent['kind'][] = ['evento', 'reuniao', 'consulta', 'aula', 'treino', 'viagem', 'outro'];
const FREQ = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' } as const;
const DT = "yyyy-MM-dd'T'HH:mm";
const dom = (d: Day) => +d.slice(8, 10);
const wday = (d: Day) => parse(d).getDay();

/* ---------- Exportar ---------- */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n');
const octets = (ch: string) => { const c = ch.codePointAt(0)!; return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
/** Dobra em 75 octetos sem partir um caractere. */
export function fold75(line: string): string {
  let out = '', n = 0;
  for (const ch of line) { const b = octets(ch); if (n + b > 75) { out += '\r\n '; n = 1; } out += ch; n += b; }
  return out;
}
const compact = (s: string) => s.replace(/[-:]/g, '');
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');

function rrule(r: Recurrence, e: CalEvent): string {
  const s = startDay(e); const d = dom(s); const p = [`FREQ=${FREQ[r.freq]}`];
  if (r.interval > 1) p.push(`INTERVAL=${r.interval}`);
  if (r.until) p.push(`UNTIL=${compact(r.until)}${e.allDay ? '' : 'T235959'}`);
  if (r.freq === 'weekly') p.push(`BYDAY=${(r.byDay?.length ? [...r.byDay].sort() : [wday(s)]).map((x) => DAYS[x]).join(',')}`, 'WKST=SU');
  // aqui o dia 31 cai no último dia do mês curto; sem isto os outros calendários pulariam o mês
  if (r.freq === 'monthly' && d > 28) p.push(d === 31 ? 'BYMONTHDAY=-1' : `BYMONTHDAY=${Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`);
  if (r.freq === 'yearly' && s.endsWith('02-29')) p.push('BYMONTH=2', 'BYMONTHDAY=-1');
  return p.join(';');
}
const trigger = (m: number) => (m === 0 ? 'PT0M' : m % 1440 === 0 ? `-P${m / 1440}D` : m % 60 === 0 ? `-PT${m / 60}H` : `-PT${m}M`);

export function toIcs(events: CalEvent[]): string {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Norte//Agenda//PT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Norte'];
  for (const raw of events) {
    if (!firstDay(raw)) continue;
    const e = align(raw);
    const at = (name: string, v: string) => (e.allDay ? `${name};VALUE=DATE:${compact(v.slice(0, 10))}` : `${name}:${compact(v)}00`);
    L.push('BEGIN:VEVENT', `UID:${esc(e.id)}@norte`, `DTSTAMP:${stamp(e.updatedAt)}`, `CREATED:${stamp(e.createdAt)}`, `LAST-MODIFIED:${stamp(e.updatedAt)}`,
      at('DTSTART', e.start), at('DTEND', e.allDay ? shiftDay(e.end.slice(0, 10), 1) : e.end), `SUMMARY:${esc(e.title)}`);
    if (e.recurrence) L.push(`RRULE:${rrule(e.recurrence, e)}`);
    for (const x of e.recurrence ? e.exceptions ?? [] : []) L.push(at('EXDATE', x + e.start.slice(10)));
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.notes) L.push(`DESCRIPTION:${esc(e.notes)}`);
    const link = safeLink(e.link ?? ''); if (link) L.push(`URL:${link}`);
    L.push(`X-NORTE-KIND:${e.kind}`, `X-NORTE-TONE:${e.tone}`);
    for (const m of e.reminders ?? []) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${trigger(m)}`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold75).join('\r\n') + '\r\n';
}

/* ---------- Importar ---------- */
interface Prop { name: string; params: Record<string, string>; value: string }
interface Vevent { props: Prop[]; alarms: Prop[][] }
/** Evento lido; kind, tone e reminders só vêm quando o arquivo diz. */
export type IcsEvent = Omit<CalEvent, 'createdAt' | 'updatedAt' | 'kind' | 'tone'> & { kind?: CalEvent['kind']; tone?: Tone };
export interface IcsResult { events: IcsEvent[]; /** repetição que o Norte não tem: entrou só a primeira data */ simplified: string[]; /** sem data válida */ skipped: number }

const unesc = (s: string) => s.replace(/\\([nN\\;,:"])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
function readProp(line: string): Prop | null {
  const m = /^([\w-]+)((?:;[\w-]+=(?:"[^"]*"|[^";:,]*)(?:,(?:"[^"]*"|[^";:,]*))*)*):([\s\S]*)$/.exec(line); if (!m) return null;
  const params: Record<string, string> = {};
  for (const [, k, v] of m[2].matchAll(/;([\w-]+)=((?:"[^"]*"|[^";])*)/g)) params[k.toUpperCase()] = v.replace(/^"|"$/g, '');
  return { name: m[1].toUpperCase(), params, value: m[3] };
}

/** Nomes do Windows (Outlook) mais comuns; o resto usa o deslocamento descrito no próprio arquivo. */
const WINDOWS: Record<string, string> = {
  'E. South America Standard Time': 'America/Sao_Paulo', 'SA Eastern Standard Time': 'America/Fortaleza', 'Bahia Standard Time': 'America/Bahia', 'Central Brazilian Standard Time': 'America/Cuiaba', 'SA Western Standard Time': 'America/Manaus',
  'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Pacific Standard Time': 'America/Los_Angeles', 'GMT Standard Time': 'Europe/London', 'Romance Standard Time': 'Europe/Paris', 'W. Europe Standard Time': 'Europe/Berlin',
};
const zones = new Map<string, Intl.DateTimeFormat | null>();
function zone(tz: string) {
  let f = zones.get(tz);
  if (f === undefined) {
    try { f = new Intl.DateTimeFormat('en-US', { timeZone: WINDOWS[tz] ?? tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { f = null; }
    zones.set(tz, f);
  }
  return f;
}
/** Hora de parede num fuso → instante. */
function zoned(utcWall: number, tz: string, offsets: Map<string, number>): Date | null {
  const f = zone(tz) ?? zone(tz.split('/').slice(-2).join('/'));
  if (!f) { const o = offsets.get(tz); return o === undefined ? null : new Date(utcWall - o * 60_000); }
  const offset = (t: number) => { const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t; };
  const first = utcWall - offset(utcWall); return new Date(utcWall - offset(first));
}

interface When { local: string; /** dia escrito no arquivo, no fuso dele */ wallDay: Day; allDay: boolean }
function readWhen(value: string, params: Record<string, string>, offsets: Map<string, number>): When | null {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(value.trim()); if (!m) return null;
  const wallDay = `${m[1]}-${m[2]}-${m[3]}`; if (!isValid(parse(wallDay))) return null;
  if (!m[4]) return { local: `${wallDay}T00:00`, wallDay, allDay: true };
  const float = `${wallDay}T${m[4]}:${m[5]}`; if (!isValid(parse(float))) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const d = m[7] ? new Date(wall) : params.TZID ? zoned(wall, params.TZID, offsets) : null;
  return { local: d ? format(d, DT) : float, wallDay, allDay: false };
}
/** Duração em minutos; null se não der para ler. */
export function readDuration(s: string): number | null {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s.trim()); if (!m) return null;
  const n = (i: number) => +(m[i] ?? 0); const v = n(2) * 10080 + n(3) * 1440 + n(4) * 60 + n(5) + Math.round(n(6) / 60);
  return m[1] === '-' && v ? -v : v;
}

/** RRULE → nosso modelo. null = não dá para representar; undefined = na prática não repete. */
function readRule(value: string, w: When, offsets: Map<string, number>): Recurrence | null | undefined {
  const r: Record<string, string> = {}; for (const p of value.toUpperCase().split(';')) { const [k, v] = p.split('='); if (v) r[k] = v; }
  const freq = (Object.keys(FREQ) as Recurrence['freq'][]).find((f) => FREQ[f] === r.FREQ); if (!freq) return null;
  if (['BYSECOND', 'BYMINUTE', 'BYHOUR', 'BYYEARDAY', 'BYWEEKNO'].some((k) => r[k])) return null;
  const s = startDay({ start: w.local }); const shift = diffDays(s, w.wallDay); const day = dom(w.wallDay);
  const out: Recurrence = { freq, interval: Math.max(1, parseInt(r.INTERVAL) || 1) };
  const md = r.BYMONTHDAY?.split(',').map(Number).sort((a, b) => a - b).join();
  if (freq === 'daily' || freq === 'weekly') {
    if (md || r.BYMONTH || r.BYSETPOS) return null;
    if (r.BYDAY) {
      const days = r.BYDAY.split(',').map((x) => DAYS.indexOf(x)); if (days.includes(-1) || (freq === 'daily' && out.interval > 1)) return null;
      // a semana aqui começa no domingo; só faz diferença pulando semanas
      if (out.interval > 1 && days.length > 1 && days.includes(0) && r.WKST !== 'SU') return null;
      out.freq = 'weekly'; out.byDay = [...new Set(days.map((x) => (x + shift + 7) % 7))].sort();
    }
  } else {
    if (r.BYDAY) return null;
    const clamp = Array.from({ length: Math.max(0, day - 27) }, (_, i) => 28 + i).join();
    const last = freq === 'monthly' ? day === 31 : w.wallDay.endsWith('02-29');
    if (md && !(md === String(day) && !r.BYSETPOS) && !(md === '-1' && last) && !(r.BYSETPOS === '-1' && md === clamp)) return null;
    if (r.BYSETPOS && !md) return null;
    if (r.BYMONTH && !(freq === 'yearly' && +r.BYMONTH === +w.wallDay.slice(5, 7))) return null;
    if (shift && (freq === 'monthly' ? day > 28 || dom(s) > 28 || s.slice(0, 7) !== w.wallDay.slice(0, 7) : w.wallDay.endsWith('02-29'))) return null;
  }
  if (r.UNTIL) {
    const u = readWhen(r.UNTIL, {}, offsets); if (!u) return null;
    const d = u.local.slice(0, 10); out.until = !u.allDay && u.local.slice(11) < w.local.slice(11) ? shiftDay(d, -1) : d;
  } else if (r.COUNT) {
    let d = firstMatch(out, s); const n = Math.min(+r.COUNT || 1, 5000);
    for (let i = 1; d && i < n; i++) d = nextAfter(out, s, d) ?? d;
    out.until = d;
  }
  const a = firstMatch(out, s);
  return a && nextAfter(out, s, a) ? out : undefined;
}

/** Hash curto e estável (cyrb53): o mesmo UID gera sempre o mesmo id. */
function hash(s: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export const idFromUid = (uid: string) => (/^[\w~-]+@norte$/.test(uid) ? uid.slice(0, -6) : `ics-${hash(uid)}`);

/** O Google manda descrições em HTML. */
const plain = (s: string) => (/<\/?(br|p|a|b|i|u|ul|ol|li|span|div|html)\b/i.test(s)
  ? s.replace(/<br\s*\/?>|<\/(p|div|li|ul|ol)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n') : s).trim();

function readBlocks(text: string) {
  const events: Vevent[] = []; const offsets = new Map<string, number>(); const stack: string[] = [];
  let ev: Vevent | null = null; let alarm: Prop[] | null = null; let tz = '';
  for (const line of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')) {
    const p = readProp(line); if (!p) continue;
    if (p.name === 'BEGIN') {
      const c = p.value.trim().toUpperCase(); stack.push(c);
      if (c === 'VEVENT') ev = { props: [], alarms: [] }; else if (c === 'VALARM' && ev) alarm = [];
    } else if (p.name === 'END') {
      const c = stack.pop();
      if (c === 'VEVENT' && ev) { events.push(ev); ev = null; } else if (c === 'VALARM' && ev && alarm) { ev.alarms.push(alarm); alarm = null; }
    } else {
      const top = stack[stack.length - 1];
      if (top === 'VALARM') alarm?.push(p); else if (top === 'VEVENT') ev?.props.push(p);
      else if (top === 'VTIMEZONE' && p.name === 'TZID') tz = p.value;
      else if (top === 'STANDARD' && p.name === 'TZOFFSETTO') { const m = /^([+-])(\d\d)(\d\d)/.exec(p.value); if (m) offsets.set(tz, (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3])); }
    }
  }
  return { events, offsets };
}

export function parseIcs(text: string): IcsResult {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('Este arquivo não é uma agenda no formato .ics.');
  const { events, offsets } = readBlocks(text);
  const out = new Map<string, IcsEvent>(); const order = new Map<string, number>(); const cancelled = new Map<string, Day[]>(); const simplified = new Map<string, string>(); let skipped = 0;
  for (const v of events) {
    const get = (n: string) => v.props.find((p) => p.name === n); const txt = (n: string) => { const s = get(n)?.value; return s ? unesc(s).trim() || undefined : undefined; };
    const st = get('DTSTART'); const w = st && readWhen(st.value, st.params, offsets); if (!w) { skipped++; continue; }
    const title = txt('SUMMARY') ?? 'Sem título'; const base = idFromUid(txt('UID') ?? `${title}|${st.value}`);
    const rid = get('RECURRENCE-ID'); const rd = rid && readWhen(rid.value, rid.params, offsets)?.local.slice(0, 10);
    if (rd) cancelled.set(base, [...(cancelled.get(base) ?? []), rd]);
    if (txt('STATUS')?.toUpperCase() === 'CANCELLED') continue;
    const id = rd ? `${base}-${rd}` : base; const seq = +(txt('SEQUENCE') ?? 0);
    if (out.has(id) && (order.get(id) ?? 0) > seq) continue;

    const en = get('DTEND'); const e = en && readWhen(en.value, en.params, offsets); const dur = get('DURATION') ? readDuration(get('DURATION')!.value) : null; const s = w.local.slice(0, 10);
    let end: string;
    if (w.allDay) { const last = e ? shiftDay(e.local.slice(0, 10), -1) : shiftDay(s, Math.max(1, Math.ceil((dur ?? 1440) / 1440)) - 1); end = `${last < s ? s : last}T23:59`; }
    else end = e && e.local >= w.local ? e.local : format(addMinutes(parse(w.local), Math.max(0, dur ?? 0)), DT);

    let recurrence: Recurrence | undefined; const rules = v.props.filter((p) => p.name === 'RRULE'); simplified.delete(id);
    if (!rd && rules.length) { const r = rules.length > 1 ? null : readRule(rules[0].value, w, offsets); if (r === null) simplified.set(id, title); else recurrence = r; }
    if (!rd && get('RDATE')) simplified.set(id, title);
    const exceptions = recurrence ? v.props.filter((p) => p.name === 'EXDATE').flatMap((p) => p.value.split(',').flatMap((x) => readWhen(x, p.params, offsets)?.local.slice(0, 10) ?? [])) : [];
    const reminders = v.alarms.flatMap((a) => {
      const t = a.find((p) => p.name === 'TRIGGER'); if (!t || t.params.RELATED === 'END' || a.some((p) => p.name === 'ACTION' && p.value === 'NONE')) return [];
      const abs = readWhen(t.value, t.params, offsets); const m = abs ? differenceInMinutes(parse(w.local), parse(abs.local)) : -(readDuration(t.value) ?? 1);
      return m >= 0 ? [m || 0] : [];
    });
    const kind = txt('X-NORTE-KIND') as CalEvent['kind']; const tone = txt('X-NORTE-TONE') as Tone; const url = txt('URL') ?? txt('X-GOOGLE-CONFERENCE'); const notes = txt('DESCRIPTION');
    const doc: IcsEvent = { id, title, start: w.local, end, allDay: w.allDay, location: txt('LOCATION'), notes: notes ? plain(notes) || undefined : undefined, link: url && /^https?:/i.test(url) ? url : undefined, recurrence, exceptions: exceptions.length ? exceptions : undefined };
    if (reminders.length) doc.reminders = [...new Set(reminders)].sort((a, b) => a - b);
    if (KINDS.includes(kind)) doc.kind = kind;
    if (TONES.some((t) => t.id === tone)) doc.tone = tone;
    out.set(id, recurrence ? align(doc) : doc); order.set(id, seq);
  }
  // ocorrência alterada no arquivo é exceção na série e evento próprio
  for (const [id, days] of cancelled) { const e = out.get(id); if (e?.recurrence) out.set(id, { ...e, exceptions: [...new Set([...(e.exceptions ?? []), ...days])].sort() }); }
  return { events: [...out.values()].filter((e) => firstDay(e)), simplified: [...simplified.values()], skipped };
}

/** Separa o que é novo, o que mudou e o que já está igual na agenda. */
export function planImport(current: CalEvent[], incoming: IcsEvent[], now = Date.now()) {
  const have = new Map(current.map((e) => [e.id, e])); const added: CalEvent[] = []; const changed: CalEvent[] = []; let same = 0;
  for (const e of incoming) {
    const old = have.get(e.id);
    if (!old) { added.push({ kind: 'evento', tone: 'anil', ...e, createdAt: now, updatedAt: now }); continue; }
    // dias tirados da série aqui continuam tirados
    const ex = e.recurrence ? [...new Set([...(old.exceptions ?? []), ...(e.exceptions ?? [])])].sort() : [];
    const next: CalEvent = { ...old, ...e, exceptions: ex.length ? ex : undefined, updatedAt: Math.max(now, old.updatedAt + 1) };
    const sig = (y: CalEvent) => { const x = align(y); return JSON.stringify([x.title, x.start, x.end, x.allDay, x.location ?? '', x.notes ?? '', safeLink(x.link ?? '') ?? '', x.kind, x.tone, x.reminders ?? [], x.recurrence && rrule(x.recurrence, x), x.recurrence ? [...(x.exceptions ?? [])].sort() : []]); };
    if (sig(next) === sig(old)) same++; else changed.push(next);
  }
  return { added, changed, same };
}
/** Eventos que ainda têm algo de `day` em diante. */
export function fromDay(events: CalEvent[], day: Day) {
  return events.filter((e) => (e.recurrence ? !e.recurrence.until || e.recurrence.until >= day || lastTouches(e, day) : e.end.slice(0, 10) >= day));
}
const lastTouches = (e: CalEvent, day: Day) => shiftDay(e.recurrence!.until!, diffDays(e.end.slice(0, 10), startDay(e))) >= day;
