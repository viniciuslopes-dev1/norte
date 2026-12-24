import { memo } from 'react';
import { CalendarClock, ListChecks, Repeat2, Timer } from 'lucide-react';
import { openTask } from '@/app/overlay';
import { fmtMin, relDay } from '@/lib/dates';
import { describeRecurrence } from '@/lib/recurrence';
import type { Day, Project, Task } from '@/lib/types';
import { Check, cx, Dot, Menu, type MenuItem } from '@/ui';
import { PRIORITIES, toggle } from './model';

interface Props { task: Task; project?: Project; day: Day; menu: (t: Task) => (MenuItem | false)[]; /** esconde o prazo quando o grupo já diz o dia */ hideDay?: boolean; card?: boolean; mark?: boolean; draggable?: boolean }
/** Uma tarefa em qualquer visão: linha na lista, bloco no quadro e na matriz. */
export const TaskItem = memo(function TaskItem({ task: t, project, day, menu, hideDay, card, mark, draggable }: Props) {
  const p = PRIORITIES[t.priority - 1]; const done = t.status === 'done'; const late = !done && !!t.due && t.due < day;
  const when = [!hideDay && t.due && relDay(t.due), t.dueTime].filter(Boolean).join(', ');
  return <li className={cx('tarefas-item', card && 'is-card', done && 'is-done', mark && 'is-mark')} data-task={t.id} draggable={draggable}
    onDragStart={(e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; }} onClick={() => openTask({ id: t.id })}>
    <Check checked={done} tone={p.tone} label={`Concluir ${t.title}`} onChange={() => toggle(t)} />
    <div className="grow">
      {/* o clique sobe para a linha; o botão existe para o teclado */}
      <button type="button" className="item-title">{t.title}</button>
      <div className="tarefas-meta">
        {t.priority <= 2 && !done && <span className={`tarefas-prio tone-${p.tone}`}>{p.label}</span>}
        {t.status === 'doing' && !card && <span className="tarefas-prio tone-sol">Fazendo</span>}
        {when && <span className={cx(late && 'is-late')}><CalendarClock size={14} aria-hidden />{when}</span>}
        {project && <span><Dot tone={project.tone} />{project.name}</span>}
        {t.subtasks.length > 0 && <span className="num"><ListChecks size={14} aria-hidden />{t.subtasks.filter((s) => s.done).length} de {t.subtasks.length}</span>}
        {!!t.estimateMin && !done && <span><Timer size={14} aria-hidden />{fmtMin(t.estimateMin)}</span>}
        {t.recurrence && <span><Repeat2 size={14} aria-hidden />{describeRecurrence(t.recurrence)}</span>}
        {t.tags.map((x) => <span key={x}>#{x}</span>)}
      </div>
    </div>
    <Menu label={`Opções de ${t.title}`} items={menu(t)} />
  </li>;
});
