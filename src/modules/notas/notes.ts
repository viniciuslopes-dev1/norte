/** Regras das notas que não dependem de tela. */
import { fmt, fold, shiftDay, today, weekOf } from '@/lib/dates';
import { create, getSettings, update } from '@/lib/store';
import type { Note, Tone } from '@/lib/types';
import { toast } from '@/ui';

export const TRASH_DAYS = 30;
export const daysLeft = (n: Note) => Math.max(0, Math.ceil((n.trashedAt! + TRASH_DAYS * 864e5 - Date.now()) / 864e5));
export const isBlank = (n: { title: string; body: string }) => !n.title.trim() && !n.body.trim();
const strip = (s: string) => s.replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s*)?)?/, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~]{1,3}/g, '').trim();
export const plainLines = (body: string) => body.split('\n').map(strip).filter(Boolean);
export const nameOf = (n: Note) => n.title.trim() || plainLines(n.body)[0]?.slice(0, 80) || 'Nota sem título';
export const words = (s: string) => s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
export const sortNotes = (l: Note[]) => [...l].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
export const byName = (a: string, b: string) => a.localeCompare(b, 'pt-BR');

const folded = new WeakMap<Note, string>();
export function matches(n: Note, terms: string[]) {
  let f = folded.get(n);
  if (f === undefined) folded.set(n, (f = fold([n.title, n.body, n.notebook ?? '', ...n.tags.map((t) => '#' + t)].join('\n'))));
  return terms.every((t) => f!.includes(t));
}

/** Começo do corpo para a prévia; na busca, começa na linha que casou. */
export function excerpt(body: string, max: number, terms: string[] = []) {
  let L = body.split('\n');
  if (terms.length) { const at = L.findIndex((l) => terms.some((t) => fold(l).includes(t))); if (at > 5) L = L.slice(at); }
  const out: string[] = []; let left = max;
  for (const l of L) {
    if (out.length >= 14 || left <= 0) { out.push('…'); break; }
    out.push(l.length > left ? l.slice(0, left).replace(/\s+\S*$/, '') + '…' : l); left -= l.length + 12;
  }
  return out.join('\n').trim();
}

export function newNote(p: Partial<Note> = {}) { return create('notes', { title: '', body: '', tags: [], pinned: false, ...p }); }
export function trash(id: string) {
  update('notes', id, { trashedAt: Date.now(), pinned: false });
  toast('Nota na lixeira', { label: 'Desfazer', run: () => restore(id) });
}
export const restore = (id: string) => update('notes', id, { trashedAt: undefined });

const asFile = (n: Note) => (n.title.trim() ? `# ${n.title.trim()}\n\n${n.body}` : n.body);
export async function copyNote(n: Note) {
  try { await navigator.clipboard.writeText(asFile(n)); toast('Nota copiada'); } catch { toast('O navegador não deixou copiar.'); }
}
export async function exportNote(n: Note) {
  const name = `${fold(nameOf(n)).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'nota'}.md`;
  const file = new File([asFile(n)], name, { type: 'text/markdown' });
  // no celular a folha de compartilhar deixa escolher onde salvar
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file); const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000); toast(`${name} baixado`);
}

export interface Template { id: string; label: string; about: string; tone?: Tone; build: () => { title: string; body: string } }
export const TEMPLATES: Template[] = [
  { id: 'branco', label: 'Em branco', about: 'Só você e a folha', build: () => ({ title: '', body: '' }) },
  { id: 'reuniao', label: 'Reunião', about: 'Pauta, decisões e próximos passos', tone: 'anil', build: () => ({ title: `Reunião de ${fmt(today(), "d 'de' MMMM")}`, body: '**Quem participou:** \n\n# Pauta\n- \n\n# Decisões\n- \n\n# Próximos passos\n- [ ] ' }) },
  { id: 'lista', label: 'Lista', about: 'Itens para ir riscando', tone: 'folha', build: () => ({ title: 'Nova lista', body: '- [ ] ' }) },
  { id: 'viagem', label: 'Diário de viagem', about: 'O dia, o lugar e o que ficou', tone: 'ceu', build: () => ({ title: 'Diário de viagem', body: `# ${fmt(today(), "EEEE, d 'de' MMMM")}\n**Onde estou:** \n\n## O que vi\n\n\n## O que comi\n\n\n## Para lembrar\n> ` }) },
  { id: 'semana', label: 'Plano semanal', about: 'Um foco e sete dias', tone: 'sol', build: () => { const w = weekOf(today(), getSettings().weekStart); return { title: `Semana de ${fmt(w[0], "d 'de' MMMM")}`, body: `**Foco da semana:** \n\n${w.map((d) => `## ${fmt(d, "EEEE, d").replace(/^./, (c) => c.toUpperCase())}\n- [ ] `).join('\n\n')}\n\n## Se sobrar tempo\n- ` }; } },
];
export const editedLabel = (t: number) => { const d = fmt(new Date(t), 'yyyy-MM-dd'); const h = fmt(new Date(t), 'HH:mm'); return d === today() ? `hoje às ${h}` : d === shiftDay(today(), -1) ? `ontem às ${h}` : fmt(d, d.slice(0, 4) === today().slice(0, 4) ? "d 'de' MMMM" : "d 'de' MMMM 'de' yyyy"); };
/** Etiqueta sem # nem espaço nas pontas; duplicada (mesmo com outro acento ou caixa) não entra. */
export const addTag = (tags: string[], raw: string) => { const t = raw.replace(/^#+/, '').trim().slice(0, 40); return !t || tags.some((x) => fold(x) === fold(t)) ? tags : [...tags, t]; };
