import { useMemo, useState } from 'react';
import { ArrowRightLeft, CalendarArrowUp, ChevronDown, Sun, Sunrise, Trash2 } from 'lucide-react';
import { fmtMin, plural, shiftDay, today } from '@/lib/dates';
import { getDoc, update } from '@/lib/store';
import type { Day, Project, Task } from '@/lib/types';
import { Button, cx, toast, type MenuItem } from '@/ui';
import { DropZone } from './DropZone';
import { byDone, byWhen, deleteTask, moveQuadrant, nextMonday, patchTask, QUADRANTS, quadrantOf, setStatus, STATUSES } from './model';
import { TaskItem } from './TaskItem';

interface ViewProps { tasks: Task[]; projects: Map<string, Project>; day: Day }
const PAGE = 20;
const del = (t: Task): MenuItem => ({ label: 'Excluir', icon: Trash2, danger: true, onClick: () => deleteTask(t.id) });

/* ---------- Lista ---------- */
const listMenu = (t: Task) => [
  t.status !== 'done' && t.due !== today() && { label: 'Fazer hoje', icon: Sun, onClick: () => patchTask(t, { due: today() }, 'Prazo mudou para hoje') },
  t.status !== 'done' && { label: 'Deixar para amanhã', icon: Sunrise, onClick: () => patchTask(t, { due: shiftDay(today(), 1) }, 'Prazo mudou para amanhã') },
  t.status !== 'done' && { label: 'Próxima segunda', icon: CalendarArrowUp, onClick: () => patchTask(t, { due: nextMonday() }, 'Prazo mudou para a próxima segunda') },
  del(t),
];
function allToToday(late: Task[]) {
  late.forEach((t) => update('tasks', t.id, { due: today() }));
  toast(`${plural(late.length, 'tarefa veio', 'tarefas vieram')} para hoje`, { label: 'Desfazer', run: () => late.forEach((t) => update('tasks', t.id, { due: t.due })) });
}
export function ListView({ tasks, projects, day }: ViewProps) {
  const [showDone, setShowDone] = useState(false); const [max, setMax] = useState(PAGE);
  const g = useMemo(() => {
    const open = tasks.filter((t) => t.status !== 'done').sort(byWhen);
    return { late: open.filter((t) => t.due && t.due < day), now: open.filter((t) => t.due === day), next: open.filter((t) => t.due && t.due > day), none: open.filter((t) => !t.due), done: tasks.filter((t) => t.status === 'done').sort(byDone) };
  }, [tasks, day]);
  const row = (hideDay?: boolean) => (t: Task) => <TaskItem key={t.id} task={t} project={projects.get(t.projectId ?? '')} day={day} menu={listMenu} hideDay={hideDay} />;
  const load = g.now.reduce((n, t) => n + (t.estimateMin ?? 0), 0);
  return <div className="tarefas-list">
    {g.late.length > 0 && <section className="is-late"><header><h2>Atrasadas</h2><span className="num">{g.late.length}</span><Button small variant="ghost" onClick={() => allToToday(g.late)}>Trazer para hoje</Button></header><ul>{g.late.map(row())}</ul></section>}
    {g.now.length > 0 && <section><header><h2>Hoje</h2><span className="num">{g.now.length}</span>{load > 0 && <span className="end">{fmtMin(load)} estimados</span>}</header><ul>{g.now.map(row(true))}</ul></section>}
    {g.next.length > 0 && <section><header><h2>Próximos dias</h2><span className="num">{g.next.length}</span></header><ul>{g.next.map(row())}</ul></section>}
    {g.none.length > 0 && <section><header><h2>Sem data</h2><span className="num">{g.none.length}</span></header><ul>{g.none.map(row())}</ul></section>}
    {g.done.length > 0 && <section>
      <button type="button" className="tarefas-fold" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><ChevronDown size={20} aria-hidden />Concluídas<span className="num">{g.done.length}</span></button>
      {showDone && <><ul>{g.done.slice(0, max).map(row())}</ul>{g.done.length > max && <Button variant="soft" small onClick={() => setMax(max + PAGE)}>Mostrar mais</Button>}</>}
    </section>}
  </div>;
}

/* ---------- Quadro ---------- */
const boardMenu = (t: Task) => [...STATUSES.filter((s) => s.value !== t.status).map((s) => ({ label: `Mover para ${s.label}`, icon: ArrowRightLeft, onClick: () => setStatus(t.id, s.value) })), del(t)];
const COLUMN_EMPTY = { todo: 'Tudo encaminhado.', doing: 'Traga para cá o que você começou.', done: 'O que terminar aparece aqui.' };
export function BoardView({ tasks, projects, day }: ViewProps) {
  const [tab, setTab] = useState<Task['status']>('todo'); const [max, setMax] = useState(PAGE);
  const cols = useMemo(() => STATUSES.map((s) => ({ ...s, items: tasks.filter((t) => t.status === s.value).sort(s.value === 'done' ? byDone : (a, b) => a.order - b.order) })), [tasks]);
  const drop = (status: Task['status'], items: Task[]) => (id: string, before: string | null) => {
    if (status === 'done') return setStatus(id, status);
    if (before === id) return;
    const rest = items.filter((t) => t.id !== id); const at = before ? rest.findIndex((t) => t.id === before) : rest.length;
    const prev = rest[at - 1]?.order; const next = rest[at]?.order;
    setStatus(id, status, prev == null && next == null ? undefined : prev == null ? next! - 1 : next == null ? prev + 1 : (prev + next) / 2);
  };
  return <>
    <div className="tarefas-tabs" role="group" aria-label="Coluna">{cols.map((c) => <button type="button" key={c.value} aria-pressed={tab === c.value} onClick={() => setTab(c.value)}><b className="num">{c.items.length}</b>{c.label}</button>)}</div>
    <div className="tarefas-board">{cols.map((c) => <DropZone key={c.value} label={c.label} className={cx('tarefas-col', `is-${c.value}`, tab === c.value && 'is-tab')} onDrop={drop(c.value, c.items)}>{(before) => <>
      <header><h2>{c.label}</h2><span className="num">{c.items.length}</span></header>
      <ul>{c.items.slice(0, c.value === 'done' ? max : undefined).map((t) => <TaskItem key={t.id} task={t} project={projects.get(t.projectId ?? '')} day={day} menu={boardMenu} card draggable mark={c.value !== 'done' && before === t.id} />)}</ul>
      {!c.items.length && <p className="tarefas-none">{COLUMN_EMPTY[c.value]}</p>}
      {c.value === 'done' && c.items.length > max && <Button variant="ghost" small block onClick={() => setMax(max + PAGE)}>Mostrar mais</Button>}
    </>}</DropZone>)}</div>
  </>;
}

/* ---------- Matriz ---------- */
const matrixMenu = (t: Task) => [...QUADRANTS.filter((q) => q.id !== quadrantOf(t, today())).map((q) => ({ label: q.label, icon: ArrowRightLeft, onClick: () => moveQuadrant(t, q.id) })), del(t)];
export function MatrixView({ tasks, projects, day }: ViewProps) {
  const by = useMemo(() => { const open = tasks.filter((t) => t.status !== 'done').sort(byWhen); return new Map(QUADRANTS.map((q) => [q.id, open.filter((t) => quadrantOf(t, day) === q.id)])); }, [tasks, day]);
  return <>
    <div className="tarefas-matrix">{QUADRANTS.map((q) => { const items = by.get(q.id)!; return <DropZone key={q.id} label={q.label} className={cx('tarefas-quad', `tone-${q.tone}`)} onDrop={(id) => { const t = getDoc('tasks', id); if (t) moveQuadrant(t, q.id); }}>{() => <>
      <header><div><h2>{q.label}</h2><p>{q.hint}</p></div><b className="num">{items.length}</b></header>
      <ul>{items.map((t) => <TaskItem key={t.id} task={t} project={projects.get(t.projectId ?? '')} day={day} menu={matrixMenu} card draggable />)}</ul>
      {!items.length && <p className="tarefas-none">{q.empty}</p>}
    </>}</DropZone>; })}</div>
    <p className="field-hint tarefas-rule">Importante é o que tem prioridade urgente ou alta. Urgente é o que vence em até dois dias. Ao mover, a prioridade e o prazo se ajustam.</p>
  </>;
}
