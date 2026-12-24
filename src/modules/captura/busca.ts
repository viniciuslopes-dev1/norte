/** Índice de busca: tudo que a pessoa guardou, telas e ações, numa lista só. */
import { ArrowRight, BookOpen, Cake, CalendarDays, CheckCircle2, FileText, FolderOpen, Home, ListChecks, NotebookPen, PenLine, PiggyBank, Pill, Plus, Receipt, Repeat, Target, UtensilsCrossed, Wallet, type LucideIcon } from 'lucide-react';
import { MODULES } from '@/app/nav';
import { openEvent, openQuick, openTask } from '@/app/overlay';
import { fmt, money, relDay, shiftDay, today } from '@/lib/dates';
import { describeRecurrence, nextAfter } from '@/lib/recurrence';
import { go } from '@/lib/router';
import { getAll } from '@/lib/store';
import type { Tone } from '@/lib/types';
import { getPin } from '@/modules/diario/lock';
import { CAT } from './kinds';
import { foldKeep } from './text';

export interface Entry { key: string; group: string; module?: string; title: string; detail?: string; body?: string; icon: LucideIcon; tone: Tone; done?: boolean; /** mais alto aparece antes no empate */ rank: number; open: () => void; hay: string; low: string }
type Raw = Omit<Entry, 'hay' | 'low' | 'rank'> & { rank?: number; words?: string };

const SCREEN_WORDS: Record<string, string> = { hoje: 'inicio painel dia', agenda: 'calendario compromissos eventos', tarefas: 'afazeres pendencias projetos', notas: 'anotacoes ideias caderno', habitos: 'rotina sequencia', metas: 'objetivos sonhos', foco: 'pomodoro cronometro timer', diario: 'humor gratidao', saude: 'agua sono peso remedios', conquistas: 'nivel recompensas loja temas', financas: 'dinheiro gastos contas orcamento', listas: 'compras mercado mala', cardapio: 'receitas refeicoes comida', casa: 'documentos garantia limpeza', pessoas: 'contatos aniversarios', biblioteca: 'livros filmes series', revisao: 'semana graficos balanco', ajustes: 'configuracoes tema escuro backup conta notificacoes' };

export function buildIndex(hidden: string[]): Entry[] {
  const out: Entry[] = []; const T = today();
  const add = (r: Raw) => { if (r.module && hidden.includes(r.module)) return; out.push({ rank: 0, ...r, hay: foldKeep([r.title, r.detail, r.body, r.words].filter(Boolean).join('\n')), low: foldKeep(r.title) }); };
  const near = (d?: string) => (d ? 1e6 - Math.abs(Date.parse(d) - Date.parse(T)) / 864e5 : 0);
  const act = (title: string, run: () => void, module: string | undefined, icon: LucideIcon, tone: Tone, words = '') => add({ key: `a/${title}`, group: 'Ações', module, title, icon, tone, open: run, words });

  for (const m of MODULES) add({ key: `m/${m.id}`, group: 'Ir para', module: m.id, title: m.label, detail: m.about, icon: m.icon, tone: m.tone, words: SCREEN_WORDS[m.id], open: () => go(m.id) });
  act('Nova tarefa', () => openTask(), 'tarefas', Plus, 'folha', 'criar adicionar'); act('Novo compromisso', () => openEvent(), 'agenda', Plus, 'anil', 'criar marcar evento reuniao');
  act('Nova nota', () => go('notas/nova'), 'notas', Plus, 'sol', 'criar escrever ideia'); act('Novo lançamento', () => go('financas/novo'), 'financas', Plus, 'coral', 'gasto despesa entrada recebi dinheiro');
  act('Novo hábito', () => openQuick('add', 'hábito: '), 'habitos', Plus, 'uva', 'criar rotina'); act('Nova meta', () => go('metas/nova'), 'metas', Plus, 'uva', 'criar objetivo');
  act('Nova pessoa', () => go('pessoas/nova'), 'pessoas', Plus, 'rosa', 'criar contato aniversario'); act('Escrever no diário', () => go(`diario/${T}`), 'diario', PenLine, 'rosa', 'humor hoje');
  act('Começar um foco', () => go('foco'), 'foco', ArrowRight, 'coral', 'pomodoro concentrar'); act('Revisar a semana', () => go('revisao'), 'revisao', ArrowRight, 'anil');

  for (const e of getAll('events')) {
    const day = e.recurrence ? nextAfter(e.recurrence, e.start.slice(0, 10), shiftDay(T, -1)) ?? e.start.slice(0, 10) : e.start.slice(0, 10);
    add({ key: `events/${e.id}`, group: 'Agenda', module: 'agenda', title: e.title, detail: [relDay(day), !e.allDay && e.start.slice(11), e.recurrence && describeRecurrence(e.recurrence).toLowerCase(), e.location].filter(Boolean).join(', '), body: e.notes, icon: CalendarDays, tone: e.tone, rank: near(day) + (day >= T ? 1e5 : 0), open: () => openEvent({ id: e.id, day }) });
  }
  const projects = new Map(getAll('projects').map((p) => [p.id, p]));
  for (const t of getAll('tasks')) add({ key: `tasks/${t.id}`, group: 'Tarefas', module: 'tarefas', title: t.title, detail: [t.status === 'done' ? 'Concluída' : t.due && relDay(t.due), projects.get(t.projectId ?? '')?.name].filter(Boolean).join(', '), body: [t.notes, ...t.subtasks.map((s) => s.text), ...t.tags.map((x) => `#${x}`)].filter(Boolean).join('\n'), icon: CheckCircle2, tone: 'folha', done: t.status === 'done', rank: (t.status === 'done' ? 0 : 2e6) + near(t.due), open: () => openTask({ id: t.id }) });
  for (const p of projects.values()) add({ key: `projects/${p.id}`, group: 'Tarefas', module: 'tarefas', title: p.name, detail: 'Projeto', icon: FolderOpen, tone: p.tone, rank: 4e6, open: () => go(`tarefas/projeto-${p.id}`) });
  for (const n of getAll('notes')) if (!n.trashedAt) add({ key: `notes/${n.id}`, group: 'Notas', module: 'notas', title: n.title || n.body.split('\n')[0].slice(0, 80) || 'Nota sem título', detail: n.notebook, body: [n.body.replace(/^#+\s|\*\*|- \[[ x]\] |^[->]\s/gm, ''), ...n.tags.map((x) => `#${x}`)].join('\n'), icon: NotebookPen, tone: n.tone ?? 'sol', rank: n.updatedAt, open: () => go(`notas/${n.id}`) });
  for (const p of getAll('people')) add({ key: `people/${p.id}`, group: 'Pessoas', module: 'pessoas', title: p.name, detail: [p.relation, p.birthday && fmt(`2024-${p.birthday.slice(-5)}`, "d 'de' MMMM")].filter(Boolean).join(', '), body: [p.phone, p.email, p.notes, p.giftIdeas].filter(Boolean).join('\n'), icon: Cake, tone: p.tone, open: () => go(`pessoas/${p.id}`) });
  for (const l of getAll('lists')) {
    const open = () => go(`listas/${l.id}`); const left = l.items.filter((i) => !i.done).length;
    add({ key: `lists/${l.id}`, group: 'Listas', module: 'listas', title: l.name, detail: left ? `${left} por fazer` : 'Tudo feito', icon: ListChecks, tone: l.tone, rank: 1, open });
    for (const i of l.items) add({ key: `lists/${l.id}/${i.id}`, group: 'Listas', module: 'listas', title: i.text, detail: [i.qty, `em ${l.name}`].filter(Boolean).join(', '), icon: ListChecks, tone: l.tone, done: i.done, open });
  }
  for (const t of getAll('transactions')) add({ key: `transactions/${t.id}`, group: 'Finanças', module: 'financas', title: t.title, detail: `${t.kind === 'entrada' ? '+ ' : ''}${money(t.cents)}, ${relDay(t.day).toLowerCase()}`, body: [CAT[t.category], t.account].filter(Boolean).join(', '), icon: Receipt, tone: t.kind === 'entrada' ? 'folha' : 'coral', rank: near(t.day), open: () => go('financas/lancamentos') });
  for (const b of getAll('bills')) add({ key: `bills/${b.id}`, group: 'Finanças', module: 'financas', title: b.name, detail: `Conta de ${money(b.cents)}, todo dia ${b.dueDay}`, icon: Wallet, tone: 'anil', rank: 2e6, open: () => go('financas/contas') });
  for (const s of getAll('savings')) add({ key: `savings/${s.id}`, group: 'Finanças', module: 'financas', title: s.name, detail: `Cofrinho com ${money(s.currentCents)}`, icon: PiggyBank, tone: s.tone, rank: 2e6, open: () => go('financas/cofrinhos') });
  for (const m of getAll('media')) add({ key: `media/${m.id}`, group: 'Biblioteca', module: 'biblioteca', title: m.title, detail: [m.author, { quero: 'quero', andamento: 'em andamento', terminei: 'terminei', larguei: 'larguei' }[m.status]].filter(Boolean).join(', '), body: m.notes, icon: BookOpen, tone: m.tone, words: m.type, rank: m.updatedAt, open: () => go(`biblioteca/${m.id}`) });
  for (const r of getAll('recipes')) add({ key: `recipes/${r.id}`, group: 'Receitas', module: 'cardapio', title: r.name, detail: r.minutes ? `${r.minutes} min` : undefined, body: [r.ingredients.join(', '), r.steps, ...r.tags].filter(Boolean).join('\n'), icon: UtensilsCrossed, tone: r.tone, open: () => go(`cardapio/${r.id}`) });
  for (const g of getAll('goals')) add({ key: `goals/${g.id}`, group: 'Metas', module: 'metas', title: g.title, detail: g.deadline && `até ${relDay(g.deadline).toLowerCase()}`, body: [g.why, ...g.milestones.map((x) => x.text)].filter(Boolean).join('\n'), icon: Target, tone: g.tone, done: g.status === 'concluida', open: () => go(`metas/${g.id}`) });
  for (const h of getAll('habits')) add({ key: `habits/${h.id}`, group: 'Hábitos', module: 'habitos', title: h.name, detail: h.archived ? 'Arquivado' : describeRecurrence({ freq: h.days.length === 7 ? 'daily' : 'weekly', interval: 1, byDay: h.days }), icon: Repeat, tone: h.tone, rank: h.archived ? 0 : 1, open: () => go(`habitos/${h.id}`) });
  for (const d of getAll('docs')) add({ key: `docs/${d.id}`, group: 'Casa e documentos', module: 'casa', title: d.name, detail: [d.expires && `vence ${relDay(d.expires).toLowerCase()}`, d.where].filter(Boolean).join(', '), body: d.notes, icon: FileText, tone: 'ceu', open: () => go('casa/documentos') });
  for (const h of getAll('homeTasks')) add({ key: `homeTasks/${h.id}`, group: 'Casa e documentos', module: 'casa', title: h.name, detail: h.room, body: h.notes, icon: Home, tone: 'ceu', open: () => go('casa') });
  for (const m of getAll('meds')) add({ key: `meds/${m.id}`, group: 'Saúde', module: 'saude', title: m.name, detail: m.dose, icon: Pill, tone: 'ceu', open: () => go('saude/remedios') });
  // com PIN criado, os textos do diário nunca saem de lá, mesmo destrancado
  if (!getPin()) for (const j of getAll('journal')) if (j.text || j.highlight || j.gratitude.length) add({ key: `journal/${j.id}`, group: 'Diário', module: 'diario', title: fmt(j.day, "d 'de' MMMM 'de' yyyy"), body: [j.text, j.highlight, ...j.gratitude, ...j.tags.map((x) => `#${x}`)].filter(Boolean).join('\n'), icon: PenLine, tone: 'rosa', rank: near(j.day), open: () => go(`diario/${j.day}`) });
  return out;
}

export const termsOf = (q: string) => foldKeep(q.normalize('NFC')).split(/\s+/).filter(Boolean);
function score(e: Entry, terms: string[]): number {
  let s = 0;
  for (const t of terms) {
    if (!e.hay.includes(t)) return 0;
    const i = e.low.indexOf(t);
    s += i === 0 ? (e.low.length === t.length ? 12 : 8) : i > 0 ? (/[a-z0-9]/.test(e.low[i - 1]) ? 3 : 6) : 1;
  }
  return s - (e.done ? 0.5 : 0);
}
export interface Group { name: string; items: Entry[]; total: number }
export function search(index: Entry[], q: string, open: string[], max = 4): Group[] {
  const terms = termsOf(q); if (!terms.length) return [];
  const m = new Map<string, { e: Entry; s: number }[]>();
  for (const e of index) { const s = score(e, terms); if (s) { const g = m.get(e.group); if (g) g.push({ e, s }); else m.set(e.group, [{ e, s }]); } }
  return [...m].map(([name, l]) => { l.sort((a, b) => b.s - a.s || b.e.rank - a.e.rank); return { name, best: l[0].s, total: l.length, items: l.slice(0, open.includes(name) ? 200 : max).map((x) => x.e) }; }).sort((a, b) => b.best - a.best);
}
/** Trechos de `text` que casam com a busca. */
export function marks(text: string, terms: string[]): [number, number][] {
  const low = foldKeep(text); const r: [number, number][] = [];
  for (const t of terms) for (let i = low.indexOf(t); i >= 0; i = low.indexOf(t, i + t.length)) r.push([i, i + t.length]);
  return r.sort((a, b) => a[0] - b[0]).reduce<[number, number][]>((o, x) => { const l = o.at(-1); if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else o.push([...x]); return o; }, []);
}
/** Pedaço do corpo em volta do primeiro termo, só quando ele não está à vista no título ou detalhe. */
export function snippet(e: Entry, terms: string[]): string | undefined {
  if (!e.body) return; const shown = foldKeep(`${e.title}\n${e.detail ?? ''}`); const miss = terms.find((t) => !shown.includes(t)); if (!miss) return;
  const i = foldKeep(e.body).indexOf(miss); if (i < 0) return;
  const a = i > 32 ? e.body.indexOf(' ', i - 32) + 1 : 0; const from = a > i ? i : a; const b = i + 70;
  return `${from ? '…' : ''}${e.body.slice(from, b).replace(/\s+/g, ' ')}${b < e.body.length ? '…' : ''}`;
}

const RECENT = 'norte:busca:recentes';
export const recents = (): string[] => { try { const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export function remember(key: string) { try { localStorage.setItem(RECENT, JSON.stringify([key, ...recents().filter((k) => k !== key)].slice(0, 6))); } catch { /* só um atalho */ } }
export function forget() { try { localStorage.removeItem(RECENT); } catch { /* nada a limpar */ } }
