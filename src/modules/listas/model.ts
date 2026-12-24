import { create, getAll, getDoc, getMeta, setMeta, uid, update } from '@/lib/store';
import { fold } from '@/lib/dates';
import type { ListItem, SimpleList, Tone } from '@/lib/types';
import { toast } from '@/ui';
import { parseItem, SECTIONS, sectionOf } from './sections';

export type Kind = SimpleList['kind'];
export const KINDS: { value: Kind; label: string; tone: Tone; done: string; hint: string }[] = [
  { value: 'compras', label: 'Compras', tone: 'folha', done: 'No carrinho', hint: 'Os itens se organizam pelas seções do mercado.' },
  { value: 'livre', label: 'Livre', tone: 'uva', done: 'Feitos', hint: 'Uma lista simples, do seu jeito.' },
  { value: 'viagem', label: 'Viagem', tone: 'ceu', done: 'Na mala', hint: 'Para arrumar a mala sem esquecer nada.' },
];
export const kindOf = (k: Kind) => KINDS.find((x) => x.value === k)!;

export const TEMPLATES: { id: string; name: string; kind: Kind; tone: Tone; items: string[] }[] = [
  { id: 'mes', name: 'Compras do mês', kind: 'compras', tone: 'folha', items: ['5 kg arroz', '2 kg feijão', '2 kg açúcar', '500 g café', '2 óleo', '1 azeite', '3 macarrão', '3 molho de tomate', '1 kg sal', '1 kg farinha de trigo', '12 leite', '1 dúzia ovos', 'Manteiga', 'Queijo', 'Frango', 'Carne moída', 'Banana', 'Cebola', 'Alho', 'Tomate', '4 detergente', 'Sabão em pó', 'Amaciante', 'Água sanitária', 'Esponja', '12 papel higiênico', 'Creme dental', '4 sabonete', 'Shampoo'] },
  { id: 'mala', name: 'Mala de viagem', kind: 'viagem', tone: 'ceu', items: ['Documento com foto', 'Passagem e reserva', 'Cartão e dinheiro', 'Carregador do celular', 'Fone de ouvido', 'Remédios', 'Escova e creme dental', 'Desodorante', 'Protetor solar', 'Roupa íntima', 'Meias', 'Camisetas', 'Calça ou bermuda', 'Casaco', 'Pijama', 'Chinelo', 'Tênis', 'Garrafa de água'] },
  { id: 'festa', name: 'Festa', kind: 'livre', tone: 'rosa', items: ['Fechar a lista de convidados', 'Mandar os convites', 'Encomendar o bolo', 'Encomendar os salgados', 'Comprar bebidas e gelo', 'Copos, pratos e guardanapos', 'Velas e fósforo', 'Decoração', 'Montar a playlist', 'Separar mesas e cadeiras'] },
  { id: 'mudanca', name: 'Mudança', kind: 'livre', tone: 'coral', items: ['Orçar o caminhão', 'Juntar caixas e fita', 'Separar o que vai para doação', 'Transferir luz e água', 'Transferir a internet', 'Avisar o condomínio', 'Etiquetar as caixas por cômodo', 'Separar documentos e valores', 'Fazer uma mala para a primeira noite', 'Trocar o segredo da fechadura', 'Atualizar o endereço no banco', 'Conferir a vistoria e entregar as chaves'] },
];

/* ---- Itens usados antes: ficam só neste aparelho e somem junto com os dados locais ---- */
interface Used { text: string; section?: string; n: number; at: number }
let used: Record<string, Used> = {};
export const loadUsed = async () => { used = { ...(await getMeta<Record<string, Used>>('listas:uso')), ...used }; };
export function remember(items: ListItem[]) {
  for (const i of items) { const k = fold(i.text); used = { ...used, [k]: { text: i.text, section: i.section, n: (used[k]?.n ?? 0) + 1, at: Date.now() } }; }
  void setMeta('listas:uso', Object.fromEntries(Object.entries(used).sort((a, b) => b[1].at - a[1].at).slice(0, 400)));
}
/** Itens de compras já usados que não estão na lista (os marcados voltam ao digitar), dos mais frequentes aos menos. */
export function suggestions(list: SimpleList, all: SimpleList[], query: string): string[] {
  const pool = new Map(Object.entries(used).map(([k, u]) => [k, { text: u.text, n: u.n }]));
  for (const l of all) if (l.kind === 'compras') for (const i of l.items) { const k = fold(i.text); const p = pool.get(k); pool.set(k, { text: i.text, n: (p?.n ?? 0) + (p ? 0 : 1) }); }
  const q = fold(query.trim());
  for (const i of list.items) if (!i.done || !q) pool.delete(fold(i.text));
  return [...pool].filter(([k]) => !q || (k !== q && (k.startsWith(q) || k.includes(` ${q}`)))).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([, v]) => v.text);
}

/* ---- Operações ---- */
export function toItem(line: string, kind: Kind): ListItem {
  if (kind === 'livre') return { id: uid(), text: line.trim(), done: false };
  const { section, ...p } = parseItem(line);
  return { id: uid(), ...p, done: false, ...(kind === 'compras' && { section: used[fold(p.text)]?.section ?? section }) };
}
/** Uma linha por item, sem os marcadores de texto colado ("- ", "• ", "[ ]", "1. "). */
export const splitLines = (t: string) => t.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•–]\s+|\d+[.)]\s+)?(?:(?:\[[ xX]?\]|[☐☑✓✔])\s*)?/, '').trim()).filter(Boolean);

export function addLines(id: string, lines: string[]) {
  const list = getDoc('lists', id); if (!list) return;
  let items = list.items; let repeated = 0; let last = ''; const added: ListItem[] = [];
  for (const line of lines) {
    const it = toItem(line, list.kind); const same = list.kind === 'compras' ? items.find((x) => fold(x.text) === fold(it.text)) : undefined;
    if (same) {
      if (!same.done) { repeated++; last = same.text; }
      items = items.map((x) => (x === same ? { ...x, done: false, qty: it.qty ?? x.qty } : x));
    } else { items = [...items, it]; }
    added.push(it);
  }
  update('lists', id, { items });
  if (list.kind === 'compras') remember(added);
  if (repeated) toast(repeated === 1 ? `${last} já estava na lista` : `${repeated} itens já estavam na lista`);
  else if (lines.length > 1) toast(`${lines.length} itens adicionados`);
}
export const patchItem = (id: string, itemId: string, p: Partial<ListItem>) => update('lists', id, (l) => ({ items: l.items.map((i) => (i.id === itemId ? { ...i, ...p } : i)) }));

/** Tira itens e oferece desfazer, devolvendo cada um à posição em que estava. */
export function dropItems(id: string, match: (i: ListItem) => boolean, msg: (n: number) => string) {
  const gone = (getDoc('lists', id)?.items ?? []).map((item, at) => ({ item, at })).filter((x) => match(x.item)); if (!gone.length) return;
  update('lists', id, (l) => ({ items: l.items.filter((i) => !match(i)) }));
  toast(msg(gone.length), { label: 'Desfazer', run: () => update('lists', id, (l) => { const items = [...l.items]; for (const g of gone) if (!items.some((i) => i.id === g.item.id)) items.splice(g.at, 0, g.item); return { items }; }) });
}
export const clearDone = (id: string) => dropItems(id, (i) => i.done, (n) => (n === 1 ? '1 item retirado' : `${n} itens retirados`));
export function uncheckAll(id: string) {
  const ids = new Set(getDoc('lists', id)?.items.filter((i) => i.done).map((i) => i.id));
  const set = (done: boolean) => update('lists', id, (l) => ({ items: l.items.map((i) => (ids.has(i.id) ? { ...i, done } : i)) }));
  set(false); toast('Tudo desmarcado', { label: 'Desfazer', run: () => set(true) });
}
export function moveItem(items: ListItem[], id: string, target: string, after: boolean, bySection: boolean): ListItem[] {
  const it = items.find((i) => i.id === id); const to = items.find((i) => i.id === target);
  if (!it || !to || it === to) return items;
  const rest = items.filter((i) => i !== it);
  rest.splice(rest.indexOf(to) + (after ? 1 : 0), 0, bySection ? { ...it, section: secOf(to) } : it);
  return rest;
}

export const secOf = (i: ListItem) => i.section || sectionOf(i.text);
export interface Group { name: string; items: ListItem[] }
export function groupItems(list: SimpleList, items: ListItem[]): Group[] {
  if (list.kind !== 'compras') return items.length ? [{ name: '', items }] : [];
  const m = new Map<string, ListItem[]>(); for (const i of items) { const s = secOf(i); m.set(s, [...(m.get(s) ?? []), i]); }
  const rank = (s: string) => { const n = (SECTIONS as readonly string[]).indexOf(s); return n < 0 ? 99 : n; };
  return [...m].sort((a, b) => rank(a[0]) - rank(b[0])).map(([name, its]) => ({ name, items: its }));
}

export const topOrder = () => Math.min(0, ...getAll('lists').map((l) => l.order)) - 1;
export function duplicate(l: SimpleList) {
  return create('lists', { name: `${l.name} (cópia)`, kind: l.kind, tone: l.tone, order: topOrder(), items: l.items.map((i) => ({ ...i, id: uid(), done: false })) });
}
export async function share(l: SimpleList) {
  const pend = l.items.filter((i) => !i.done);
  const text = [l.name, ...groupItems(l, pend.length ? pend : l.items).map((g) => [g.name, ...g.items.map((i) => `- ${i.text}${i.qty ? ` (${i.qty})` : ''}`)].filter(Boolean).join('\n'))].join('\n\n');
  if (navigator.share) try { await navigator.share({ title: l.name, text }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Lista copiada, é só colar na conversa'); } catch { toast('Não consegui copiar neste navegador'); }
}
