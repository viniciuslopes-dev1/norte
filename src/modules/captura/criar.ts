/** Leva o que foi entendido para a loja. Cada criação devolve a frase do aviso e o desfazer. */
import { addMinutes, format } from 'date-fns';
import { newTask } from '@/lib/actions';
import { fold, money, parse as toDate, plural, relDay, shiftDay, today } from '@/lib/dates';
import { create, getAll, getDoc, remove, uid, update } from '@/lib/store';
import type { CalEvent, ListItem, Project, SimpleList, Task } from '@/lib/types';
import { topOrder } from '@/modules/listas/model';
import type { Parsed } from './parse';

const squash = (s: string) => fold(s).replace(/[\s_-]+/g, '');
/** #trabalho vira projeto quando existe um projeto com esse nome; o resto é etiqueta. */
export function splitTags(tags: string[]): { project?: Project; tags: string[] } {
  const projects = getAll('projects').filter((p) => !p.archived); let project: Project | undefined;
  const rest = tags.filter((t) => { const p = !project && projects.find((x) => squash(x.name) === squash(t)); if (p) project = p; return !p; });
  return { project, tags: rest };
}
const GROCERY = /^(compras?|(super)?mercado|feira|padaria|hortifruti|acougue)$/;
export function targetList(name?: string): { list?: SimpleList; name: string; kind: SimpleList['kind'] } {
  const lists = [...getAll('lists')].sort((a, b) => a.order - b.order); const q = fold(name ?? 'compras').trim(); const grocery = GROCERY.test(q);
  const list = lists.find((l) => fold(l.name) === q) ?? lists.find((l) => q.length > 2 && (fold(l.name).includes(q) || q.includes(fold(l.name)))) ?? (grocery ? lists.find((l) => l.kind === 'compras') : undefined);
  return { list, name: list?.name ?? name ?? 'Compras', kind: list?.kind ?? (grocery ? 'compras' : 'livre') };
}

export function taskOf(p: Parsed): Partial<Task> & { title: string } {
  const { project, tags } = splitTags(p.tags); const span = p.time && p.endTime ? (+p.endTime.slice(0, 2) - +p.time.slice(0, 2)) * 60 + +p.endTime.slice(3) - +p.time.slice(3) : 0;
  return { title: p.title, due: p.day, dueTime: p.day ? p.time : undefined, priority: p.priority, tags, projectId: project?.id, recurrence: p.recurrence, estimateMin: p.minutes ?? (span > 0 ? span : undefined) };
}
export function eventOf(p: Parsed): Omit<CalEvent, 'id' | 'createdAt' | 'updatedAt'> {
  const day = p.day ?? today(); const allDay = !p.time; const start = `${day}T${p.time ?? '00:00'}`; let end = `${p.endDay ?? day}T23:59`;
  if (!allDay) end = p.endTime ? `${p.endDay ?? (p.endTime <= p.time! ? shiftDay(day, 1) : day)}T${p.endTime}` : format(addMinutes(toDate(p.endDay ? `${p.endDay}T${p.time}` : start), p.minutes ?? 60), "yyyy-MM-dd'T'HH:mm");
  return { title: p.title, start, end, allDay, tone: p.tone, kind: p.eventKind, recurrence: p.recurrence, reminders: p.reminder != null ? [p.reminder] : allDay ? [] : [15], notes: p.tags.length ? p.tags.map((t) => `#${t}`).join(' ') : undefined };
}
const EMOJI: [RegExp, string][] = [[/agua/, '💧'], [/\bler\b|leitura|livro/, '📖'], [/medit/, '🧘'], [/trein|academia|muscul/, '💪'], [/corr(er|ida)/, '🏃'], [/caminh|andar/, '🚶'], [/dormir|sono/, '🌙'], [/estud|escrev/, '✏️'], [/fruta|comer/, '🍎'], [/remedio|vitamina/, '💊'], [/orar|rezar|grat/, '🙏']];
export const habitDays = (p: Parsed) => (p.recurrence?.freq === 'weekly' && p.recurrence.byDay?.length ? p.recurrence.byDay : [0, 1, 2, 3, 4, 5, 6]);

export const ready = (p: Parsed) => (p.kind === 'gasto' ? !!p.cents : p.kind === 'lista' ? p.items.length > 0 : !!p.title);

export function save(p: Parsed): { text: string; undo: () => void } {
  switch (p.kind) {
    case 'tarefa': { const t = newTask(taskOf(p)); return { text: t.due ? `Tarefa para ${relDay(t.due).toLowerCase()}` : 'Tarefa criada', undo: remover('tasks', t.id) }; }
    case 'compromisso': { const e = create('events', eventOf(p)); return { text: `Marcado: ${relDay(e.start.slice(0, 10)).toLowerCase()}${p.time ? `, ${p.time}` : ''}`, undo: remover('events', e.id) }; }
    case 'gasto': { const t = create('transactions', { kind: p.flow, title: p.title, cents: p.cents!, day: p.day ?? today(), category: p.category, account: p.account }); return { text: `${p.flow === 'saida' ? 'Gasto' : 'Entrada'} de ${money(t.cents)}`, undo: remover('transactions', t.id) }; }
    case 'nota': { const n = create('notes', { title: p.title, body: p.body, tags: p.tags, pinned: false }); return { text: 'Nota salva', undo: remover('notes', n.id) }; }
    case 'habito': {
      const order = Math.max(0, ...getAll('habits').map((h) => h.order)) + 1; const f = fold(p.title);
      const h = create('habits', { name: p.title, emoji: EMOJI.find(([re]) => re.test(f))?.[1] ?? '⭐', tone: 'uva', days: habitDays(p), target: p.target ?? 1, unit: p.unit, time: p.time, order });
      return { text: 'Hábito criado', undo: remover('habits', h.id) };
    }
    case 'lista': return addToList(p);
  }
}
const remover = (c: 'tasks' | 'events' | 'transactions' | 'notes' | 'habits' | 'lists', id: string) => () => { remove(c, id); };

function addToList(p: Parsed) {
  const t = targetList(p.listName); const made = p.items.map((i): ListItem => ({ id: uid(), text: i.text, done: false, ...(i.qty && { qty: i.qty }), ...(t.kind === 'compras' && { section: i.section }) }));
  const text = `${made.length === 1 ? made[0].text : plural(made.length, 'item', 'itens')} em ${t.name}`;
  if (!t.list) { const l = create('lists', { name: t.name, kind: t.kind, tone: t.kind === 'compras' ? 'folha' : 'uva', items: made, order: topOrder() }); return { text, undo: remover('lists', l.id) }; }
  const id = t.list.id; const before = new Map(t.list.items.map((i) => [i.id, i])); let items = t.list.items; const touched = new Set<string>();
  for (const m of made) {
    const same = items.find((i) => fold(i.text) === fold(m.text));
    if (same) { touched.add(same.id); items = items.map((i) => (i === same ? { ...i, done: false, qty: m.qty ?? i.qty } : i)); } else { touched.add(m.id); items = [...items, m]; }
  }
  update('lists', id, { items });
  return { text, undo: () => { if (getDoc('lists', id)) update('lists', id, (l) => ({ items: l.items.flatMap((i) => (!touched.has(i.id) ? [i] : before.has(i.id) ? [before.get(i.id)!] : [])) })); } };
}
