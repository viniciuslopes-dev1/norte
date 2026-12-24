import { relDay, fold, parse, shiftDay, today } from '@/lib/dates';
import { toggleTask } from '@/lib/actions';
import { create, getAll, getDoc, remove, update } from '@/lib/store';
import type { Day, Project, Task, Tone } from '@/lib/types';
import { toast } from '@/ui';

export const PRIORITIES: { value: Task['priority']; label: string; tone?: Tone }[] = [
  { value: 1, label: 'Urgente', tone: 'coral' }, { value: 2, label: 'Alta', tone: 'sol' }, { value: 3, label: 'Normal' }, { value: 4, label: 'Baixa' },
];
export const STATUSES: { value: Task['status']; label: string }[] = [{ value: 'todo', label: 'A fazer' }, { value: 'doing', label: 'Fazendo' }, { value: 'done', label: 'Feito' }];
export const nextMonday = (): Day => shiftDay(today(), (8 - parse(today()).getDay()) % 7 || 7);

export interface Filters { projectId?: string; tag?: string; priority?: Task['priority']; q: string }
export function filterTasks(tasks: Task[], f: Filters, projects: Map<string, Project>): Task[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    if (f.projectId && t.projectId !== f.projectId) return false;
    if (f.tag && !t.tags.includes(f.tag)) return false;
    if (f.priority && t.priority !== f.priority) return false;
    if (!words.length) return true;
    const text = fold([t.title, t.notes, ...t.tags, ...t.subtasks.map((s) => s.text), projects.get(t.projectId ?? '')?.name].join(' '));
    return words.every((w) => text.includes(w));
  });
}
export const byWhen = (a: Task, b: Task) => (a.due ?? '9').localeCompare(b.due ?? '9') || (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') || a.priority - b.priority || a.order - b.order;
export const byDone = (a: Task, b: Task) => (b.doneAt ?? 0) - (a.doneAt ?? 0);

/** Muda um campo com aviso e desfazer. */
export function patchTask(t: Task, patch: Partial<Task>, text: string) {
  const back = Object.fromEntries(Object.keys(patch).map((k) => [k, t[k as keyof Task]])) as Partial<Task>;
  update('tasks', t.id, patch); toast(text, { label: 'Desfazer', run: () => update('tasks', t.id, back) });
}
export function setStatus(id: string, status: Task['status'], order?: number) {
  const t = getDoc('tasks', id); if (!t) return;
  if (order != null) update('tasks', id, { order });
  if (t.status === status) return;
  if (status !== 'done') { update('tasks', id, { status, doneAt: undefined }); return; }
  const before = new Set(getAll('tasks').map((x) => x.id));
  toggleTask(id);
  const born = getAll('tasks').find((x) => !before.has(x.id));
  toast(born?.due ? `Concluída. A próxima fica para ${relDay(born.due).toLowerCase()}` : 'Tarefa concluída', {
    label: 'Desfazer', run: () => { update('tasks', id, { status: t.status, doneAt: undefined, order: t.order }); if (born) remove('tasks', born.id); },
  });
}
export const toggle = (t: Task) => setStatus(t.id, t.status === 'done' ? 'todo' : 'done');
export function deleteTask(id: string) { const undo = remove('tasks', id); toast('Tarefa excluída', { label: 'Desfazer', run: undo }); }

/** As tarefas ficam; só perdem o vínculo com o projeto. */
export function deleteProject(p: Project) {
  const ids = getAll('tasks').filter((t) => t.projectId === p.id).map((t) => t.id);
  ids.forEach((id) => update('tasks', id, { projectId: undefined }));
  const undo = remove('projects', p.id);
  toast(ids.length ? 'Projeto excluído. As tarefas continuam aqui' : 'Projeto excluído', { label: 'Desfazer', run: () => { undo(); ids.forEach((id) => update('tasks', id, { projectId: p.id })); } });
}
export function archiveProject(p: Project, archived: boolean) {
  update('projects', p.id, { archived });
  toast(archived ? 'Projeto arquivado' : 'Projeto de volta à lista', { label: 'Desfazer', run: () => update('projects', p.id, { archived: !archived }) });
}
export const newProject = (name: string, tone: Tone) => create('projects', { name, tone, order: Date.now() });

/* ---------- Eisenhower ---------- */
export type Quadrant = 'agora' | 'planejar' | 'rapido' | 'depois';
export const QUADRANTS: { id: Quadrant; label: string; hint: string; tone: Tone; empty: string }[] = [
  { id: 'agora', label: 'Fazer agora', hint: 'Urgente e importante', tone: 'coral', empty: 'Nada pegando fogo.' },
  { id: 'planejar', label: 'Planejar', hint: 'Importante, sem pressa', tone: 'anil', empty: 'O que faz diferença no longo prazo mora aqui.' },
  { id: 'rapido', label: 'Resolver rápido', hint: 'Urgente, pouco importante', tone: 'sol', empty: 'Nenhuma miudeza com prazo perto.' },
  { id: 'depois', label: 'Deixar para depois', hint: 'Nem urgente nem importante', tone: 'pedra', empty: 'Nada esperando por aqui.' },
];
/** Importante: prioridade urgente ou alta. Urgente: prazo em até 2 dias, ou prioridade urgente. */
const near = (t: Task, day: Day) => !!t.due && t.due <= shiftDay(day, 2);
export function quadrantOf(t: Task, day: Day): Quadrant {
  const urgent = near(t, day) || t.priority === 1;
  return t.priority <= 2 ? (urgent ? 'agora' : 'planejar') : urgent ? 'rapido' : 'depois';
}
export function moveQuadrant(t: Task, q: Quadrant) {
  const day = today(); if (quadrantOf(t, day) === q) return;
  const patch: Partial<Task> = {}; const low = t.priority === 4 ? 4 : 3;
  if (q === 'agora') patch.priority = near(t, day) ? 2 : 1;
  if (q === 'planejar') { patch.priority = 2; if (near(t, day)) patch.due = shiftDay(day, 7); }
  if (q === 'rapido') { patch.priority = low; if (!near(t, day)) patch.due = day; }
  if (q === 'depois') { patch.priority = low; if (near(t, day)) patch.due = shiftDay(day, 7); }
  const what = [patch.priority !== t.priority && `prioridade ${PRIORITIES[patch.priority! - 1].label.toLowerCase()}`, patch.due && `prazo ${relDay(patch.due).toLowerCase()}`].filter(Boolean).join(' e ');
  patchTask(t, patch, `Agora com ${what}`);
}
