import { getDaysInMonth } from 'date-fns';
import { openTask } from '@/app/overlay';
import { diffDays, fmt, parse, plural, shiftDay, today } from '@/lib/dates';
import { birthdayOn } from '@/lib/dayItems';
import { update } from '@/lib/store';
import type { Day, Person } from '@/lib/types';
import { toast } from '@/ui';

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const firstName = (p: { name: string }) => (/^(dona|seu|dr\.?|dra\.?|tia|tio|vó|vô)$/i.test(p.name.split(/\s+/)[0]) ? p.name.split(/\s+/).slice(0, 2).join(' ') : p.name.split(/\s+/)[0]);
export function initials(name: string) {
  const w = name.replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? '?') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}

export interface Birthday { person: Person; day: Day; inDays: number; /** idade que completa; ausente sem o ano */ age?: number }
export function nextBirthday(person: Person, T: Day): Birthday | undefined {
  const year = +T.slice(0, 4); let day = birthdayOn(person, year); if (!day) return;
  if (day < T) day = birthdayOn(person, year + 1)!;
  const born = person.birthday!.startsWith('--') ? 0 : +person.birthday!.slice(0, 4); const age = born ? +day.slice(0, 4) - born : 0;
  return { person, day, inDays: diffDays(day, T), age: age > 0 ? age : undefined };
}
export const upcoming = (people: Person[], T: Day) => people.map((p) => nextBirthday(p, T)).filter((b): b is Birthday => !!b).sort((a, b) => a.inDays - b.inDays || a.person.name.localeCompare(b.person.name, 'pt-BR'));
export const countdown = (n: number) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`);
export const birthdayLabel = (b: string) => (b.startsWith('--') ? `${+b.slice(-2)} de ${MONTHS[+b.slice(2, 4) - 1]}` : fmt(b, "d 'de' MMMM 'de' yyyy"));

/** Dias além do combinado; undefined quando ainda não é hora. Sem conversa registrada, já é hora. */
export function overdueBy(p: Person, T: Day): number | undefined {
  if (!p.cadenceDays) return; if (!p.lastContact) return 0;
  const n = diffDays(T, p.lastContact) - p.cadenceDays; return n >= 0 ? n : undefined;
}
export const ago = (d: Day, T: Day) => { const n = diffDays(T, d); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };
export const lastTalk = (p: Person, T: Day) => (p.lastContact ? `Última conversa ${ago(p.lastContact, T)}` : 'Nenhuma conversa registrada');
export const cadenceLabel = (n: number) => ({ 7: 'Toda semana', 14: 'A cada duas semanas', 30: 'Todo mês', 60: 'A cada dois meses', 90: 'A cada três meses', 180: 'A cada seis meses', 365: 'Uma vez por ano' })[n] ?? `A cada ${plural(n, 'dia', 'dias')}`;
export function talkedToday(p: Person) {
  const before = p.lastContact; update('people', p.id, { lastContact: today() });
  toast(`Conversa com ${firstName(p)} registrada`, { label: 'Desfazer', run: () => update('people', p.id, { lastContact: before }) });
}

/** Número para wa.me, com 55 nos brasileiros. undefined quando falta o DDD. */
export function waNumber(phone?: string): string | undefined {
  if (!phone) return; let d = phone.replace(/\D/g, '');
  if (phone.trim().startsWith('+')) return d.length >= 8 ? d : undefined;
  if (d.startsWith('00')) return d.length > 10 ? d.slice(2) : undefined;
  if (d.startsWith('0')) d = d.length >= 13 ? d.slice(3) : d.slice(1); // 0 + operadora + DDD, ou 0 + DDD
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d.startsWith('55') && (d.length === 12 || d.length === 13) ? d : undefined;
}
export const telHref = (phone: string) => { const w = waNumber(phone); return `tel:${w ? `+${w}` : phone.replace(/[^\d*#+]/g, '')}`; };
export const waHref = (phone?: string, text?: string) => { const w = waNumber(phone); return w && `https://wa.me/${w}${text ? `?text=${encodeURIComponent(text)}` : ''}`; };
export function prettyPhone(phone: string) {
  const w = waNumber(phone); const m = w?.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : phone;
}

/** Uma ideia por linha; texto antigo sem quebra de linha pode vir separado por vírgula. */
export const splitIdeas = (s?: string) => (s ?? '').split(s?.includes('\n') ? '\n' : /[,;]\s+/).map((x) => x.trim()).filter(Boolean);
export const joinIdeas = (l: string[]) => (l.length ? `${l.join('\n')}\n` : undefined);

export function giftTask(p: Person, idea?: string) {
  const T = today(); const b = nextBirthday(p, T); const due = b && (b.inDays > 5 ? shiftDay(b.day, -5) : T);
  openTask({ defaults: { title: idea ? `Presente para ${firstName(p)}: ${idea}` : `Comprar presente para ${firstName(p)}`, due, notes: b ? `Aniversário ${fmt(b.day, "d 'de' MMMM")}` : undefined, tags: ['presente'] } });
}
/** Posição de um dia no ano, de 0 a 1, com meses de largura igual. */
export const yearPos = (d: Day) => (+d.slice(5, 7) - 1 + (+d.slice(8, 10) - .5) / getDaysInMonth(parse(d))) / 12;
