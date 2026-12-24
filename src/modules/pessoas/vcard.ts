/** Leitura de contatos .vcf (vCard 2.1, 3 e 4: iPhone, Google, Android). Só o que o Norte usa. */
import { getDaysInMonth } from 'date-fns';
import { fold } from '@/lib/dates';
import type { Person } from '@/lib/types';
import { waNumber } from './people';

export interface Card { name: string; phone?: string; email?: string; birthday?: string }
interface Prop { name: string; params: Record<string, string[]>; value: string }

/** Os bytes do arquivo viram texto: UTF-8, UTF-16 com marca ou o Latin-1 de agendas antigas. */
export function decodeFile(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

function decodeQP(s: string, charset = 'utf-8') {
  const enc = new TextEncoder(); const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[\da-f]{2}$/i.test(s.slice(i + 1, i + 3))) { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else { const ch = String.fromCodePoint(s.codePointAt(i)!); out.push(...enc.encode(ch)); i += ch.length - 1; }
  }
  try { return new TextDecoder(charset).decode(new Uint8Array(out)); } catch { return new TextDecoder().decode(new Uint8Array(out)); }
}

/** Junta as linhas dobradas: começo com espaço (3 e 4) ou fim com "=" em quoted-printable (2.1). */
function unfold(text: string): string[] {
  const out: string[] = []; let soft = false;
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const last = out.length - 1;
    if (soft) out[last] = out[last].slice(0, -1) + raw;
    else if (/^[ \t]/.test(raw) && last >= 0) out[last] += raw.slice(1);
    else out.push(raw);
    const cur = out[out.length - 1]; soft = cur.endsWith('=') && /^[^:]*QUOTED-PRINTABLE/i.test(cur);
  }
  return out;
}
/** Corta no separador, menos dentro de aspas. */
function cut(s: string, sep: string): string[] {
  const out = ['']; let q = false;
  for (const c of s) { if (c === '"') q = !q; else if (c === sep && !q) out.push(''); else out[out.length - 1] += c; }
  return out;
}
function readProp(line: string): Prop | undefined {
  let q = false; let i = 0; for (; i < line.length; i++) { if (line[i] === '"') q = !q; else if (line[i] === ':' && !q) break; }
  if (i >= line.length) return;
  const [head, ...rest] = cut(line.slice(0, i), ';'); const params: Prop['params'] = {};
  for (const r of rest) { // "TYPE=CELL", ou só "CELL" no 2.1
    const eq = r.indexOf('='); const k = eq < 0 ? (/^(quoted-printable|base64)$/i.test(r) ? 'ENCODING' : 'TYPE') : r.slice(0, eq).toUpperCase();
    (params[k] ??= []).push(...r.slice(eq + 1).split(',').map((x) => x.trim().toLowerCase()));
  }
  const value = line.slice(i + 1);
  return { name: head.slice(head.lastIndexOf('.') + 1).trim().toUpperCase(), params, value: params.ENCODING?.includes('quoted-printable') ? decodeQP(value, params.CHARSET?.[0]) : value };
}
const unescape = (s: string) => s.replace(/\\(.)/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c)).replace(/\s+/g, ' ').trim();
const parts = (s: string) => (s.match(/(?:\\.|[^;\\])*(?:;|$)/g) ?? []).map((x) => unescape(x.replace(/;$/, '')));

/** BDAY → 'yyyy-MM-dd' ou '--MM-dd'. O iPhone grava 1604 quando não sabe o ano. */
export function readBirthday(value: string, omitYear?: string): string | undefined {
  const m = value.trim().match(/^(\d{4}|--)-?(\d{2})-?(\d{2})(?:$|[T ])/); if (!m) return;
  const [, y, mo, d] = m; const year = y === '--' || y === omitYear || +y < 1800 ? 0 : +y;
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > getDaysInMonth(new Date(year || 2000, +mo - 1))) return;
  return year ? `${y}-${mo}-${d}` : `--${mo}-${d}`;
}

const best = (l: Prop[], extra?: string) => {
  const score = (p: Prop) => (p.params.PREF || p.params.TYPE?.includes('pref') ? 2 : 0) + (extra && p.params.TYPE?.includes(extra) ? 3 : 0) - (p.params.TYPE?.includes('fax') ? 9 : 0);
  return l.filter((p) => p.value.trim()).sort((a, b) => score(b) - score(a))[0]?.value;
};
export function parseVCards(text: string): Card[] {
  const out: Card[] = []; let props: Prop[] | null = null;
  for (const line of unfold(text)) {
    const t = line.trim().toUpperCase();
    if (t === 'BEGIN:VCARD') { props = []; continue; }
    if (t === 'END:VCARD') { const c = props && toCard(props); if (c) out.push(c); props = null; continue; }
    if (props) { const p = readProp(line); if (p) props.push(p); }
  }
  return out;
}
function toCard(props: Prop[]): Card | undefined {
  const all = (n: string) => props.filter((p) => p.name === n); const first = (n: string) => all(n)[0]?.value ?? '';
  const [family = '', given = '', middle = ''] = parts(first('N'));
  const phone = unescape(best(all('TEL'), 'cell') ?? '').replace(/^tel:/i, '').replace(/;.*$/, '') || undefined;
  const email = unescape(best(all('EMAIL')) ?? '').replace(/^mailto:/i, '') || undefined;
  const name = unescape(first('FN')) || [given, middle, family].filter(Boolean).join(' ') || unescape(first('NICKNAME')) || parts(first('ORG'))[0] || '';
  if (!name) return;
  const b = all('BDAY')[0];
  return { name, phone, email, birthday: b && readBirthday(b.value, b.params['X-APPLE-OMIT-YEAR']?.[0]) };
}

export interface Candidate { card: Card; /** quem já está em Pessoas */ existing?: Person; /** dados que faltavam em `existing` */ patch?: Partial<Card> }
const phoneKey = (p?: string) => waNumber(p) ?? (p?.replace(/\D/g, '') || undefined);
const nameKey = (n: string) => fold(n).replace(/\s+/g, ' ').trim();
/** Mesmo nome, a não ser que os telefones digam que são pessoas diferentes. */
const sameName = (a: Card, b: Card) => nameKey(a.name) === nameKey(b.name) && !(a.phone && b.phone && phoneKey(a.phone) !== phoneKey(b.phone));
const missing = (from: Card, to: Card): Partial<Card> => Object.fromEntries((['phone', 'email', 'birthday'] as const).filter((k) => from[k] && !to[k]).map((k) => [k, from[k]]));

/** Junta repetidos do próprio arquivo e compara com quem já está salvo. */
export function matchCards(cards: Card[], people: Person[]): Candidate[] {
  const byName = new Map<string, Card[]>(); const unique: Card[] = [];
  for (const c of cards) {
    const k = nameKey(c.name); const same = byName.get(k)?.find((x) => sameName(x, c));
    if (same) Object.assign(same, missing(c, same)); else { const n = { ...c }; unique.push(n); byName.set(k, [...(byName.get(k) ?? []), n]); }
  }
  const names = new Map<string, Person[]>(); const phones = new Map<string, Person>(); const emails = new Map<string, Person>();
  for (const p of people) {
    const k = nameKey(p.name); names.set(k, [...(names.get(k) ?? []), p]);
    const ph = phoneKey(p.phone); if (ph && !phones.has(ph)) phones.set(ph, p);
    const em = p.email?.toLowerCase(); if (em && !emails.has(em)) emails.set(em, p);
  }
  return unique.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((card) => {
    const byNameHit = names.get(nameKey(card.name))?.find((p) => sameName(p, card));
    const existing = byNameHit ?? phones.get(phoneKey(card.phone) ?? '-') ?? emails.get(card.email?.toLowerCase() ?? '-');
    // telefone igual com outro nome pode ser um número compartilhado: só completa quando o nome confere
    const patch = byNameHit && missing(card, byNameHit);
    return { card, existing, patch: patch && Object.keys(patch).length ? patch : undefined };
  });
}
