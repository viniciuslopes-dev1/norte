/** Contas de dinheiro sem React nem loja: tudo em centavos inteiros e meses 'yyyy-MM'. */
import { diffDays, fold } from '@/lib/dates';
import type { Bill, Day, Saving, Transaction, TxCategory } from '@/lib/types';

export const CAT_LABEL: Record<TxCategory, string> = {
  moradia: 'Moradia', mercado: 'Mercado', 'comer-fora': 'Comer fora', transporte: 'Transporte', saude: 'Saúde', lazer: 'Lazer',
  educacao: 'Educação', assinaturas: 'Assinaturas', compras: 'Compras', salario: 'Salário', extra: 'Renda extra', outros: 'Outros',
};
type Tx = Pick<Transaction, 'kind' | 'title' | 'cents' | 'day' | 'category' | 'account'>;

/* ---------- Meses ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
export const monthOf = (d: Day) => d.slice(0, 7);
export function shiftMonth(m: string, n: number) { const i = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`; }
export const daysIn = (m: string) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
/** Dia 31 em fevereiro vira 28 ou 29. */
export const dayIn = (m: string, day: number): Day => `${m}-${pad(Math.min(day, daysIn(m)))}`;

/* ---------- Totais ---------- */
export interface Totals { in: number; out: number; net: number }
export function totals(txs: Pick<Transaction, 'kind' | 'cents'>[]): Totals {
  let i = 0, o = 0; for (const t of txs) if (t.kind === 'entrada') i += t.cents; else o += t.cents;
  return { in: i, out: o, net: i - o };
}
/** Diferença de saldo para o mês anterior. No mês corrente os dois são cortados no mesmo dia, para comparar igual com igual. */
export function compare(txs: Transaction[], month: string, today: Day): { delta: number; untilDay?: number } | null {
  const prev = shiftMonth(month, -1); const cut = month === monthOf(today) ? +today.slice(8) : 31;
  const pick = (m: string) => txs.filter((t) => monthOf(t.day) === m && +t.day.slice(8) <= cut);
  const before = pick(prev); if (!before.length) return null;
  return { delta: totals(pick(month)).net - totals(before).net, untilDay: cut < 31 ? cut : undefined };
}
export function byCategory(txs: Transaction[]): { category: TxCategory; cents: number; count: number }[] {
  const m = new Map<TxCategory, { category: TxCategory; cents: number; count: number }>();
  for (const t of txs) if (t.kind === 'saida') { const c = m.get(t.category) ?? { category: t.category, cents: 0, count: 0 }; c.cents += t.cents; c.count++; m.set(t.category, c); }
  return [...m.values()].sort((a, b) => b.cents - a.cents);
}
export function groupByDay(txs: Transaction[]): { day: Day; items: Transaction[]; net: number }[] {
  const m = new Map<Day, Transaction[]>();
  for (const t of txs) { const l = m.get(t.day); if (l) l.push(t); else m.set(t.day, [t]); }
  return [...m].sort((a, b) => b[0].localeCompare(a[0])).map(([day, l]) => ({ day, items: l.sort((a, b) => b.createdAt - a.createdAt), net: totals(l).net }));
}
/** `n` meses terminando em `end`; `sum` é o saldo de tudo que foi lançado até o fim de cada mês. */
export function series(txs: Transaction[], end: string, n = 6): (Totals & { month: string; sum: number })[] {
  const months = Array.from({ length: n }, (_, i) => shiftMonth(end, i - n + 1)); const by = new Map(months.map((m) => [m, [] as Transaction[]]));
  let sum = 0;
  for (const t of txs) { const m = monthOf(t.day); if (m < months[0]) sum += t.kind === 'entrada' ? t.cents : -t.cents; else by.get(m)?.push(t); }
  return months.map((month) => { const t = totals(by.get(month)!); sum += t.net; return { month, ...t, sum }; });
}
/** Marcas redondas para o eixo, sempre passando pelo zero. */
export function ticks(min: number, max: number): number[] {
  const lo = Math.min(0, min), hi = Math.max(0, max, lo + 10000); const raw = (hi - lo) / 4; const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw)!; const out: number[] = [];
  for (let i = Math.floor(lo / step); i <= Math.ceil(hi / step); i++) out.push(i * step);
  return out;
}

/* ---------- Parcelas ---------- */
/** Os centavos que sobram vão um a um para as primeiras parcelas. */
export function split(cents: number, n: number): number[] { const base = Math.floor(cents / n), rest = cents - base * n; return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0)); }
export const installments = (cents: number, n: number, day: Day) => split(cents, n).map((c, i) => ({ cents: c, day: dayIn(shiftMonth(monthOf(day), i), +day.slice(8)) }));

/* ---------- Contas do mês ---------- */
export interface BillRow { bill: Bill; month: string; day: Day; paid: boolean; /** dias até vencer; negativo = atraso */ days: number }
/** Contas valem do mês em que foram cadastradas em diante, para não nascerem atrasadas no passado. */
export function billRows(bills: Bill[], month: string, today: Day): BillRow[] {
  return bills.filter((b) => { const c = new Date(b.createdAt); return b.paidMonths.includes(month) || (b.active && month >= `${c.getFullYear()}-${pad(c.getMonth() + 1)}`); })
    .map((bill) => { const day = dayIn(month, bill.dueDay); return { bill, month, day, paid: bill.paidMonths.includes(month), days: diffDays(day, today) }; })
    .sort((a, b) => a.day.localeCompare(b.day));
}

/* ---------- Orçamento ---------- */
export interface Pace { left: number; used: number; /** parte do mês que já passou */ elapsed: number; perDay: number; state: 'ok' | 'rapido' | 'estourou' }
export function pace(spent: number, limit: number, month: string, today: Day): Pace {
  const n = daysIn(month), cur = monthOf(today); const d = month < cur ? n : month > cur ? 0 : +today.slice(8);
  const left = limit - spent, used = limit ? spent / limit : 1, elapsed = d / n, daysLeft = month < cur ? 0 : n - Math.max(d, 1) + 1;
  return { left, used, elapsed, perDay: left > 0 && daysLeft ? Math.floor(left / daysLeft) : 0, state: left < 0 ? 'estourou' : month === cur && used > elapsed + 0.05 ? 'rapido' : 'ok' };
}
/** Média de gasto por categoria nos 3 meses anteriores que têm algum lançamento. */
export function averages(txs: Transaction[], month: string): Map<TxCategory, number> {
  const from = shiftMonth(month, -3); const past = txs.filter((t) => { const m = monthOf(t.day); return m >= from && m < month; });
  const n = new Set(past.map((t) => monthOf(t.day))).size || 1;
  return new Map(byCategory(past).map((c) => [c.category, Math.round(c.cents / n)]));
}

/* ---------- Cofrinho ---------- */
export function savingPlan(s: Pick<Saving, 'targetCents' | 'currentCents' | 'deadline'>, today: Day): { left: number; done: boolean; late: boolean; months: number; perMonth: number } {
  const left = Math.max(0, s.targetCents - s.currentCents), done = s.targetCents > 0 && !left; if (!s.deadline || !left) return { left, done, late: false, months: 0, perMonth: 0 };
  if (s.deadline < today) return { left, done, late: true, months: 0, perMonth: 0 };
  const m = (d: Day) => +d.slice(0, 4) * 12 + +d.slice(5, 7); const months = Math.max(1, m(s.deadline) - m(today) + (s.deadline.slice(8) > today.slice(8) ? 1 : 0));
  return { left, done, late: false, months, perMonth: Math.ceil(left / months) };
}

/* ---------- CSV ---------- */
// aspas simples na frente impede a planilha de executar um texto que comece como fórmula
const cell = (s: string) => { const v = /^[=+\-@\t]/.test(s) ? `'${s}` : s; return /[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const brDay = (d: Day) => d.split('-').reverse().join('/');
export function toCSV(txs: Tx[]): string {
  const rows = [...txs].sort((a, b) => a.day.localeCompare(b.day)).map((t) => [brDay(t.day), t.kind === 'entrada' ? 'Entrada' : 'Saída', t.title, CAT_LABEL[t.category], t.account ?? '', `${Math.floor(t.cents / 100)},${pad(t.cents % 100)}`].map(cell).join(';'));
  return '\uFEFF' + ['Data;Tipo;Descrição;Categoria;Conta;Valor', ...rows].join('\r\n') + '\r\n';
}
/** Aceita 1.234,56, 1,234.56, 1234.5, -R$ 10 e (10,00). */
export function parseCents(s: string): number | null {
  const neg = /^\s*\(|[-−]/.test(s); const v = s.replace(/[^\d.,]/g, ''); if (!/\d/.test(v)) return null;
  const m = v.match(/^(.*?)(?:[.,](\d{1,2}))?$/)!; const c = Number(m[1].replace(/\D/g, '') || 0) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(c) ? (neg ? -c : c) : null;
}
export function parseDay(s: string): Day | null {
  const iso = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})/), br = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);
  const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : br ? [+br[3] + (br[3].length === 2 ? 2000 : 0), +br[2], +br[1]] : [0, 0, 0];
  return y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(`${y}-${pad(m)}`) ? `${y}-${pad(m)}-${pad(d)}` : null;
}
function cells(text: string, sep: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') cur += c; else if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
    else if (c === '"' && !cur) q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); out.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out.filter((r) => r.some((x) => x.trim()));
}
const HEAD = { day: ['data', 'date', 'dia'], value: ['valor', 'amount', 'quantia'], title: ['descricao', 'historico', 'title', 'titulo', 'lancamento', 'estabelecimento', 'description', 'detalhes'], kind: ['tipo'], category: ['categoria', 'category'], account: ['conta', 'account'] };
/** Lê a exportação do Norte ou o extrato de um banco: basta ter colunas de data e valor. Sem coluna Tipo, negativo é saída. */
export function parseCSV(text: string): { rows: Tx[]; skipped: number; signed: boolean } {
  text = text.replace(/^\uFEFF/, ''); const nl = text.split('\n', 30);
  const sep = [';', ',', '\t'].map((s) => [s, Math.max(...nl.map((l) => l.split(s).length))] as const).sort((a, b) => b[1] - a[1])[0][0];
  const all = cells(text, sep); const find = (r: string[], k: keyof typeof HEAD) => { const f = r.map((x) => fold(x.trim())); const e = f.findIndex((x) => HEAD[k].includes(x)); return e >= 0 ? e : f.findIndex((x) => HEAD[k].some((h) => x.startsWith(h))); };
  // extratos costumam trazer linhas de título antes do cabeçalho
  const h = all.findIndex((r) => find(r, 'day') >= 0 && find(r, 'value') >= 0); if (h < 0) throw new Error('Não achei as colunas Data e Valor neste arquivo.');
  const at = Object.fromEntries((Object.keys(HEAD) as (keyof typeof HEAD)[]).map((k) => [k, find(all[h], k)])) as Record<keyof typeof HEAD, number>;
  const kinds = all.slice(h + 1).map((r) => fold((r[at.kind] ?? '').trim())); const typed = at.kind >= 0 && kinds.some((k) => /^(entrada|saida|receita|despesa|credito|debito)/.test(k));
  const rows: Tx[] = []; let skipped = 0;
  all.slice(h + 1).forEach((r, i) => {
    const day = parseDay(r[at.day] ?? ''), v = parseCents(r[at.value] ?? ''); if (!day || !v) { skipped++; return; }
    const kind = typed ? (/^(entrada|receita|credito)/.test(kinds[i]) ? 'entrada' : 'saida') : v > 0 ? 'entrada' : 'saida';
    const c = fold((r[at.category] ?? '').trim()); const category = (Object.keys(CAT_LABEL) as TxCategory[]).find((k) => k === c || fold(CAT_LABEL[k]) === c) ?? (kind === 'entrada' ? 'extra' : 'outros');
    rows.push({ kind, day, category, cents: Math.abs(v), title: (r[at.title] ?? '').trim().replace(/^'(?=[=+\-@])/, '') || CAT_LABEL[category], account: r[at.account]?.trim() || undefined });
  });
  return { rows, skipped, signed: !typed };
}
/** Tira o que já está lançado, contando repetições: dois cafés iguais no mesmo dia continuam sendo dois. */
export function onlyNew(rows: Tx[], have: Tx[]): Tx[] {
  const key = (t: Tx) => `${t.day}|${t.kind}|${t.cents}|${fold(t.title)}`; const n = new Map<string, number>(); for (const t of have) n.set(key(t), (n.get(key(t)) ?? 0) + 1);
  return rows.filter((t) => { const k = key(t), c = n.get(k) ?? 0; if (c) n.set(k, c - 1); return !c; });
}
