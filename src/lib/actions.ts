/** Ações com regra de negócio usadas por mais de um módulo. */
import { shiftDay, today } from './dates';
import { matches, nextAfter } from './recurrence';
import { create, getDoc, uid, update } from './store';
import type { Day, Task } from './types';

/** Conclui/reabre. Tarefa recorrente gera a próxima ao concluir. */
export function toggleTask(id: string) {
  const t = getDoc('tasks', id); if (!t) return;
  if (t.status === 'done') { update('tasks', id, { status: 'todo', doneAt: undefined }); return; }
  update('tasks', id, { status: 'done', doneAt: Date.now() });
  if (t.recurrence) {
    const base = t.due ?? today();
    const anchor = t.recurrence.start && matches(t.recurrence, t.recurrence.start, base) ? t.recurrence.start : base;
    const next = nextAfter(t.recurrence, anchor, base < today() ? shiftDay(today(), -1) : base);
    // id previsível: concluir em dois aparelhos (ou reabrir e concluir de novo) não duplica
    if (next && !getDoc('tasks', `${id.split('~')[0]}~${next}`)) {
      const { id: _i, createdAt: _c, updatedAt: _u, doneAt: _d, ...rest } = t;
      create('tasks', { ...rest, id: `${id.split('~')[0]}~${next}`, status: 'todo', due: next, recurrence: { ...t.recurrence, start: anchor }, subtasks: t.subtasks.map((s) => ({ ...s, done: false })) });
    }
  }
}
/** Marca valor de um hábito no dia (0 desmarca). */
export function setHabit(habitId: string, day: Day, value: number) { create('habitLogs', { id: `${habitId}:${day}`, habitId, day, value: Math.max(0, value) }); }
export function newTask(p: Partial<Task> & { title: string }): Task {
  return create('tasks', { status: 'todo', priority: 3, tags: [], subtasks: [], order: Date.now(), ...p, id: p.id ?? uid() });
}
/** Marca/desmarca uma conta do mês ('yyyy-MM') e cria/remove o lançamento correspondente. */
export { payBill } from './bills';
