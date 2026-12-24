/** Datas, horas, durações e repetições em português. Trabalha sobre o texto já sem acento do Scanner. */
import { addDays, addMinutes, addMonths, addYears, getDaysInMonth } from 'date-fns';
import { shiftDay, toDay, parse as toDate } from '@/lib/dates';
import { matches } from '@/lib/recurrence';
import type { Day, Recurrence } from '@/lib/types';
import type { Scanner } from './text';

const NUMW: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30 };
const N = `(\\d{1,3}|${Object.keys(NUMW).join('|')})`;
const num = (s: string) => NUMW[s] ?? Number(s);
const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES = `(${MONTHS.join('|')}|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\\b`;
const monthOf = (s: string) => MONTHS.findIndex((m) => m.startsWith(s));
const DOW = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
/** "segunda via", "quinta parcela": ordinal, não dia */
const NOTORD = '(?!\\s+(?:via|parcela|fase|mao|opcao|vez|parte|etapa|chance|temporada|dose|edicao|prova|aula|revisao)\\b)';
const DIA = `(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]?feira)?\\b${NOTORD}`;
const ABBR = '(dom|seg|ter|qua|qui|sex|sab)\\b\\.?';
const dowOf = (s: string) => DOW.findIndex((d) => d.startsWith(s.slice(0, 3)));
const PREP = '(?:(?:para|pra|pro|na|no|nesta|neste|nessa|nesse|esta|este|essa|esse|em|de|do|da|a partir de|ate)\\s+(?:o\\s+|a\\s+)?)?';

export interface When { day?: Day; endDay?: Day; time?: string; endTime?: string; minutes?: number; recurrence?: Recurrence; reminder?: number; /** a pessoa escreveu o dia */ explicitDay: boolean; range: boolean }

const mk = (y: number, m: number, d: number): Day | undefined => (m >= 0 && m < 12 && d >= 1 && d <= getDaysInMonth(new Date(y, m)) ? toDay(new Date(y, m, d)) : undefined);

/** Cada regra: expressão e o dia que ela significa. `past` procura para trás (gasto "na sexta" já aconteceu). */
function dateRules(now: Date, past: boolean): [string, (m: RegExpExecArray) => Day | undefined][] {
  const T = toDay(now); const y = now.getFullYear(); const mo = now.getMonth();
  const plus = (n: number, u: string) => toDay(u.startsWith('sem') ? addDays(now, n * 7) : u.startsWith('m') ? addMonths(now, n) : u.startsWith('a') ? addYears(now, n) : addDays(now, n));
  const domOf = (d: number) => {
    for (let i = 0; i < 12; i++) { const b = new Date(y, mo + (past ? -i : i)); const r = mk(b.getFullYear(), b.getMonth(), d); if (r && (past ? r <= T : r >= T)) return r; }
  };
  const dm = (d: number, m: number, yy?: string) => {
    if (yy) return mk(+yy < 100 ? 2000 + +yy : +yy, m, d);
    // 29/02 pode levar até 8 anos para existir
    for (let i = 0; i < 9; i++) { const r = mk(y + (past ? -i : i), m, d); if (r && (past ? r <= T : r >= T)) return r; }
  };
  const nextDow = (w: number) => (past ? shiftDay(T, -(((now.getDay() - w + 7) % 7) || 7)) : shiftDay(T, ((w - now.getDay() + 7) % 7) || 7));
  const monday = shiftDay(T, 7 - ((now.getDay() + 6) % 7));
  return [
    ['depois de amanha\\b', () => shiftDay(T, 2)], ['anteontem\\b', () => shiftDay(T, -2)], ['amanha\\b', () => shiftDay(T, 1)], ['ontem\\b', () => shiftDay(T, -1)], ['(?:hoje|hj)\\b', () => T],
    [`(?:daqui(?:\\s+(?:a|ha))?|em|dentro de)\\s+${N}\\s+(dias?|semanas?|mes(?:es)?|anos?)\\b`, (m) => plus(num(m[1]), m[2])],
    [`(?:dia\\s+)?(\\d{1,2})[ºo°]?\\s+de\\s+${MES}(?:(?:\\s+de|\\s+do)?\\s+(20\\d\\d)\\b)?`, (m) => dm(+m[1], monthOf(m[2]), m[3])],
    [`dia\\s+primeiro\\s+de\\s+${MES}`, (m) => dm(1, monthOf(m[1]))],
    ['(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])', (m) => dm(+m[1], +m[2] - 1, m[3])],
    ['dia\\s+(\\d{1,2})\\s+(?:do|no)\\s+(?:proximo mes|mes que vem)\\b', (m) => { const b = addMonths(new Date(y, mo), 1); return mk(b.getFullYear(), b.getMonth(), +m[1]); }],
    ['dia\\s+(\\d{1,2}|primeiro)[º°]?(?![\\d:/h])(?:\\s+(?:deste|desse) mes\\b)?', (m) => domOf(m[1] === 'primeiro' ? 1 : +m[1])],
    [`${DIA}\\s+(?:que vem|da semana que vem|da proxima semana)\\b`, (m) => shiftDay(monday, (dowOf(m[1]) + 6) % 7)],
    [`(?:proxim[ao]\\s+|ultim[ao]\\s+)?${DIA}(?:\\s+passad[ao]\\b)?`, (m) => nextDow(dowOf(m[1]))],
    [`${ABBR}(?=\\s*(?:$|\\u0001|\\d|as\\s|,))`, (m) => (m[1] === 'ter' ? undefined : nextDow(dowOf(m[1])))],
    ['(?:semana que vem|proxima semana)\\b', () => monday],
    ['(?:mes que vem|proximo mes)\\b', () => toDay(addMonths(new Date(y, mo), 1))],
    ['(?:fim de semana|fds)\\b', () => (now.getDay() === 6 || now.getDay() === 0 ? T : nextDow(6))],
    ['(?:fim|final) do mes\\b', () => toDay(new Date(y, mo + 1, 0))],
  ];
}

const hm = (h: number, m = 0) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
const PER = '(?:\\s*(?:da|de|a|pela|na)\\s+(manha|tarde|noite|madrugada)\\b)';
const H = '(\\d{1,2})(?::(\\d{2})(?:\\s?h)?|\\s?(h)(?:oras?|rs?|s)?(\\d{2})?(?:\\s+e\\s+(meia)\\b)?|(?:\\s+e\\s+(meia)\\b)?)(?![\\w/:]|[.,]\\d)';
/** grupos de H a partir de i: hora, :min, h, min, meia, meia */
function clock(m: RegExpExecArray, i: number, per?: string): { h: number; m: number } | null {
  let h = +m[i]; const min = m[i + 1] ? +m[i + 1] : m[i + 3] ? +m[i + 3] : m[i + 4] || m[i + 5] ? 30 : 0;
  if (h > 24 || min > 59 || (h === 24 && min)) return null;
  if (h === 24) h = 0;
  if (per === 'tarde' || per === 'noite') { if (h < 12) h += 12; else if (h === 12 && per === 'noite') h = 0; }
  else if (per) { if (h === 12) h = 0; }
  else if (h >= 1 && h <= 5 && !m[i + 1] && !m[i + 2]) h += 12; // "às 3" no dia a dia é 15h
  return { h, m: min };
}
const DEFAULT = { manha: 9, tarde: 15, noite: 20, madrugada: 5 } as Record<string, number>;

function recurrence(s: Scanner): { r?: Recurrence; dom?: number } {
  let r: Recurrence | undefined; let dom: number | undefined;
  const set = (freq: Recurrence['freq'], interval = 1, byDay?: number[]) => { r = byDay ? { freq, interval, byDay: [...new Set(byDay)].sort() } : { freq, interval }; };
  const one = `(?:domingos?|segundas?|tercas?|quartas?|quintas?|sextas?|sabados?|dom|seg|ter|qua|qui|sex|sab)(?:[- ]?feiras?)?\\b`;
  const sep = '\\s*(?:,|/|\\be\\b)\\s*(?:(?:toda|todo|na|no|de|as|aos)\\s+)?';
  const days = (t: string) => [...t.matchAll(new RegExp(one, 'g'))].map((m) => dowOf(m[0]));
  s.take('\\b(?:todo|cada)(?:\\s+o)?\\s+dia\\s+(\\d{1,2})(?![\\d:h/])(?:\\s+do\\s+mes)?', (m) => { if (+m[1] < 1 || +m[1] > 31) return false; dom = +m[1]; set('monthly'); })
  || s.take('\\b(?:dia sim,?\\s*(?:e\\s+)?(?:outro|dia)\\s+nao|um dia sim,?\\s*(?:e\\s+)?outro nao)\\b', () => set('daily', 2))
  || s.take(`\\b(?:a )?cada\\s+${N}\\s+(dias?|semanas?|mes(?:es)?|anos?)\\b`, (m) => set(m[2].startsWith('d') ? 'daily' : m[2].startsWith('s') ? 'weekly' : m[2].startsWith('m') ? 'monthly' : 'yearly', Math.max(1, num(m[1]))))
  || s.take('\\b(?:de\\s+)?seg(?:unda)?(?:[- ]feira)?\\s+(?:a|ate)\\s+sex(?:ta)?(?:[- ]feira)?\\b|\\b(?:em\\s+|nos\\s+|todos\\s+os\\s+)?dias\\s+(?:de semana|uteis)\\b|\\btodo dia util\\b', () => set('weekly', 1, [1, 2, 3, 4, 5]))
  || s.take(`\\btod(?:a|o|as as|os os)\\s+(?!os\\b)${one}(?:${sep}${one})*`, (m) => set('weekly', 1, days(m[0])))
  || s.take(`\\b(?:(?:as|aos|nas|nos)\\s+)?(?:segundas|tercas|quartas|quintas|sextas|sabados|domingos)\\b(?:[- ]feiras)?(?:${sep}${one})*`, (m) => set('weekly', 1, days(m[0])))
  || s.take('\\btod[oa]s?\\s+(?:os\\s+|as\\s+)?(?:fim|fins|final|finais)\\s+de\\s+semana\\b', () => set('weekly', 1, [0, 6]))
  || s.take('\\b(?:todo (?:santo )?dia|todos os dias|diariamente)\\b', () => set('daily'))
  || s.take('\\b(?:toda|todas as)\\s+(?=(?:manha|tarde|noite)s?\\b)', () => set('daily'))
  || s.take('\\b(?:toda semana|todas as semanas|semanalmente)\\b', () => set('weekly'))
  || s.take('\\bquinzenal(?:mente)?\\b', () => set('weekly', 2))
  || s.take('\\b(?:todo mes|todos os meses|mensalmente)\\b', () => set('monthly'))
  || s.take('\\b(?:todo ano|todos os anos|anualmente)\\b', () => set('yearly'));
  return { r, dom };
}

export function readWhen(s: Scanner, now: Date, o: { verb: boolean; past: boolean }): When {
  const w: When = { explicitDay: false, range: false }; const T = toDay(now); const rules = dateRules(now, o.past);
  s.take(`\\b(?:(?:me\\s+)?(?:avis\\w+|lembr\\w+)\\s+)?(?:com\\s+)?${N}\\s*(min(?:utos?)?|h(?:oras?)?|dias?)\\s+antes\\b`, (m) => { w.reminder = num(m[1]) * (m[2][0] === 'm' ? 1 : m[2][0] === 'h' ? 60 : 1440); });
  const { r, dom } = recurrence(s); w.recurrence = r;
  if (r) for (const [re, f] of rules) if (s.take(`\\bate\\s+(?:o\\s+|a\\s+)?${re}`, (m) => { const d = f(m); if (!d) return false; r.until = d; })) break;

  // horas relativas: "daqui a 2 horas"
  s.take(`\\b(?:daqui(?:\\s+(?:a|ha))?|em|dentro de)\\s+(meia hora|${N}\\s*(h(?:oras?)?|min(?:utos?)?))\\b`, (m) => {
    if (o.verb && m[0].startsWith('em')) return false;
    const d = addMinutes(now, m[1] === 'meia hora' ? 30 : num(m[2]) * (m[3][0] === 'h' ? 60 : 1)); w.day = toDay(d); w.time = hm(d.getHours(), d.getMinutes()); w.explicitDay = true;
  });

  // intervalo de dias: "de 12 a 15 de março", "do dia 10 ao dia 12", "de sexta a domingo"
  if (!w.day) s.take(`\\b(?:de|do|entre)(\\s+(?:o\\s+)?dia)?\\s+(\\d{1,2})(?:/(\\d{1,2})|\\s+de\\s+${MES})?\\s+(?:a|ao|ate|e)(\\s+(?:o\\s+)?dia)?\\s+(\\d{1,2})(?:/(\\d{1,2})|\\s+de\\s+${MES})?(?![\\w:/])`, (m) => {
    const mA = m[3] ? +m[3] - 1 : m[4] ? monthOf(m[4]) : undefined; const mB = m[7] ? +m[7] - 1 : m[8] ? monthOf(m[8]) : undefined;
    if (!m[1] && !m[5] && mA === undefined && mB === undefined) return false;
    let y = now.getFullYear(); const base = mA ?? mB ?? (+m[2] < now.getDate() ? now.getMonth() + 1 : now.getMonth());
    let a = mk(y + (base > 11 ? 1 : 0), base % 12, +m[2]); if (a && a < T) a = mk(++y, base % 12, +m[2]);
    if (!a) return false;
    const b0 = mB ?? +a.slice(5, 7) - 1; const b = mk(+a.slice(0, 4) + (b0 < +a.slice(5, 7) - 1 ? 1 : 0), b0, +m[6]);
    if (!b || b <= a) return false; w.day = a; w.endDay = b; w.explicitDay = true;
  }) || s.take(`\\bde\\s+${DIA}\\s+a\\s+${DIA}`, (m) => {
    w.day = shiftDay(T, ((dowOf(m[1]) - now.getDay() + 7) % 7) || 7); w.endDay = shiftDay(w.day, ((dowOf(m[2]) - dowOf(m[1]) + 7) % 7) || 7); w.explicitDay = true;
  });

  if (!w.day && !dom) for (const [re, f] of rules) if (s.take(`\\b${PREP}${re}`, (m) => { const d = f(m); if (!d) return false; w.day = d; w.explicitDay = true; })) break;
  // "sexta, dia 12": o dia da semana é repetição do que já foi entendido
  if (w.day) s.take(`\\b(?:na\\s+|no\\s+)?${DIA}(?=[\\s,(]*\\u0001)|(?<=\\u0001[\\s,(]*)${DIA}`);

  const noon = () => s.take('\\b(?:ao\\s+|as\\s+|a\\s+|o\\s+)?(meio[- ]?dia|meia[- ]?noite)(?:\\s+e\\s+(meia)\\b)?(?!\\w)', (m) => { const mid = m[1].startsWith('meia'); w.time = hm(mid ? 0 : 12, m[2] ? 30 : 0); if (mid && w.day && !w.recurrence) w.day = shiftDay(w.day, 1); });
  const dur = (min: number) => { if (!min) return false; w.minutes = min; };
  s.take(`\\b(?:por|durante|com duracao de)\\s+${N}\\s*h(?:oras?)?(?:\\s*(\\d{2})\\b|\\s+e\\s+(meia)\\b)?(?!\\w)`, (m) => dur(num(m[1]) * 60 + (m[2] ? +m[2] : m[3] ? 30 : 0)))
  || s.take(`\\b(?:por\\s+|durante\\s+)?(?:(uma|duas|tres|1|2|3)\\s*h(?:oras?)?\\s+e\\s+meia|(meia)\\s+hora)\\b`, (m) => (!o.verb && /^[123]h/.test(m[0].replace(' ', '')) ? false : dur(m[2] ? 30 : num(m[1]) * 60 + 30)))
  || s.take(`\\b(?:por\\s+|durante\\s+)?${N}\\s*min(?:utos?|s)?\\b`, (m) => dur(num(m[1])))
  || s.take(`(?<!\\bas\\s+)\\b(uma|duas|tres|quatro)\\s+horas?\\b(?!\\s+(?:da|de)\\s+(?:manha|tarde|noite))`, (m) => dur(num(m[1]) * 60));

  // intervalo de horas
  s.take(`\\b(?:(das?|de|entre(?:\\s+as)?)\\s+)?(?<!\\d[.,:/])${H}${PER}?\\s*(?:\\bas\\b|\\bate(?:\\s+as)?\\b|\\ba\\b|\\be\\b(?:\\s+as\\b)?|-|–)\\s*${H}${PER}?`, (m) => {
    const lead = m[1]; const unit = m[3] || m[4] || m[10] || m[11] || m[8] || m[15];
    if (!unit && !(lead === 'das' || lead?.startsWith('entre'))) return false;
    if (/\be\b(?!\s+meia)/.test(m[0]) && !lead?.startsWith('entre')) return false;
    const per2 = m[15]; const a = clock(m, 2, m[8] ?? (per2 && +m[2] <= +m[9] ? per2 : undefined)); const b = clock(m, 9, per2); if (!a || !b) return false;
    const am = a.h * 60 + a.m; let bm = b.h * 60 + b.m; if (bm <= am && b.h < 12 && !per2 && bm + 720 > am) bm += 720;
    w.time = hm(a.h, a.m); w.endTime = hm(Math.floor(bm / 60), bm % 60); w.range = true;
  });
  if (!w.time) noon();
  // "estudar 1h" é duração; "acordar 6h" é horário
  if (!w.time && !w.minutes && o.verb && !/^\W*(?:acordar|sair|chegar|buscar|levar|pegar|tomar|almocar|jantar)\b/.test(s.low)) s.take('(?<!\\bas\\s+)(?<![\\d.,:/])\\b([1-4])\\s?h(?:oras?)?(\\d{2})?\\b(?!\\s+(?:da|de)\\s+(?:manha|tarde|noite))', (m) => dur(+m[1] * 60 + +(m[2] ?? 0)));
  if (!w.time) {
    const single = (m: RegExpExecArray, i: number, per?: string) => { const c = clock(m, i, per); if (!c) return false; w.time = hm(c.h, c.m); };
    const words = Object.keys(NUMW).slice(0, 14).join('|');
    s.take(`\\b(?:a partir d)?as\\s+(?:umas\\s+)?${H}(?:${PER}|(?=\\s*(?:$|\\u0001|[,!#]|(?:em|no|na|com|de|do|da|hoje|amanha|por|pra|para)\\b)))`, (m) => single(m, 1, m[7]))
    || s.take(`\\ba[s]?\\s+(${words})(?:\\s+horas?)?(?:\\s+e\\s+(meia|\\d{1,2}))?(?:${PER}|(?=\\s*(?:$|\\u0001|,)))`, (m) => { let h = num(m[1]); if (m[3] === 'tarde' || m[3] === 'noite') h = h < 12 ? h + 12 : h; else if (!m[3] && h <= 5) h += 12; w.time = hm(h, m[2] === 'meia' ? 30 : +(m[2] ?? 0)); })
    || s.take(`(?<![\\d.,:/])\\b${H}${PER}`, (m) => single(m, 1, m[7]))
    || s.take(`(?<![\\d.,:/])\\b${H}`, (m) => (m[2] || m[3] ? single(m, 1) : false));
  }
  if (w.time && !w.minutes && !w.range) s.take('(?<![\\d.,:/])\\b([1-9])\\s?h(?:oras?)?(\\d{2})?\\b', (m) => dur(+m[1] * 60 + +(m[2] ?? 0)));
  // "de manhã", "à noite": completa ou define a hora
  s.take('\\b(?:(?:de|a|pela|da|na)\\s+)?(?<=\\b(?:de|a|pela|da|na)\\s+|\\u0001\\s*)(manha|tarde|noite|madrugada)s?\\b(?:\\s+cedo\\b)?', (m) => {
    const p = m[1]; if (!w.time) { w.time = hm(DEFAULT[p]); return; }
    const h = +w.time.slice(0, 2); if (w.range) return; if ((p === 'tarde' || p === 'noite') && h < 12) w.time = hm(h + 12, +w.time.slice(3));
  }) || (!w.time && s.take('(?<=\\u0001\\s*)cedo\\b', () => { w.time = '08:00'; }));

  // dia final
  const passed = w.time ? w.time < hm(now.getHours(), now.getMinutes()) : false;
  if (w.recurrence) {
    let a = w.day ?? (passed ? shiftDay(T, 1) : T);
    if (dom) for (let i = 0; i < 62; i++) { const x = shiftDay(a, i); const dt = toDate(x); if (dt.getDate() === Math.min(dom, getDaysInMonth(dt)) && (dom <= 28 || dt.getDate() === dom)) { a = x; break; } }
    else if (w.recurrence.byDay) for (let i = 0; i < 7 && !matches(w.recurrence, a, a); i++) a = shiftDay(a, 1);
    w.day = a;
    if (w.recurrence.freq === 'weekly' && !w.recurrence.byDay) w.recurrence.byDay = [toDate(a).getDay()];
  } else if (!w.day && w.time) w.day = passed ? shiftDay(T, 1) : T;
  return w;
}
