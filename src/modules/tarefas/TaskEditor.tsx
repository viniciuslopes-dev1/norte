import { useEffect, useState } from 'react';
import { Timer, Trash2 } from 'lucide-react';
import { newTask } from '@/lib/actions';
import { today } from '@/lib/dates';
import { go } from '@/lib/router';
import { getDoc, update } from '@/lib/store';
import type { Task } from '@/lib/types';
import { ask, Button, FieldGroup, IconButton, Segmented, Sheet, Textarea, TitleInput, toast } from '@/ui';
import { DueField, EstimateField, ProjectField, RepeatField, TagsField } from './fields';
import { deleteTask, PRIORITIES, setStatus, STATUSES } from './model';
import { Subtasks } from './Subtasks';
import './editor.css';

type Draft = Pick<Task, 'title' | 'notes' | 'status' | 'priority' | 'due' | 'dueTime' | 'projectId' | 'tags' | 'subtasks' | 'recurrence' | 'estimateMin'>;
const FIELDS: (keyof Draft)[] = ['title', 'notes', 'status', 'priority', 'due', 'dueTime', 'projectId', 'tags', 'subtasks', 'recurrence', 'estimateMin'];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const flip = (id: string) => (d: { subtasks: Task['subtasks'] }) => ({ subtasks: d.subtasks.map((s) => (s.id === id ? { ...s, done: !s.done } : s)) });

export default function TaskEditor({ id, defaults, onClose }: { id?: string; defaults?: Partial<Task>; onClose: () => void }) {
  const [base, setBase] = useState<Draft>(() => {
    const t = { title: '', status: 'todo', priority: 3, tags: [], subtasks: [], ...defaults, ...(id ? getDoc('tasks', id) : undefined) } as Task;
    return Object.fromEntries(FIELDS.map((k) => [k, t[k]])) as unknown as Draft;
  });
  const [d, setD] = useState(base); const [error, setError] = useState(false); const [missing] = useState(() => !!id && !getDoc('tasks', id));
  useEffect(() => { if (missing) { toast('Essa tarefa não existe mais'); onClose(); } }, [missing, onClose]);
  if (missing) return null;
  const set = (p: Partial<Draft>) => setD((o) => ({ ...o, ...p }));
  const changed = FIELDS.filter((k) => !same(d[k], base[k]));

  const save = (): string | undefined => {
    const title = d.title.trim(); if (!title) { setError(true); return; }
    const { status, ...rest } = d; const clean = { ...rest, title, notes: d.notes?.trim() || undefined, subtasks: d.subtasks.filter((s) => s.text.trim()), recurrence: d.recurrence && { ...d.recurrence, interval: d.recurrence.interval || 1 } };
    let key = id;
    // grava só o que mudou aqui: o resto pode ter mudado em outra tela ou aparelho
    if (id && getDoc('tasks', id)) update('tasks', id, Object.fromEntries(changed.filter((k) => k !== 'status').map((k) => [k, clean[k as keyof typeof clean]])));
    else { key = newTask({ ...defaults, ...clean, id }).id; if (status !== 'done') toast('Tarefa criada'); }
    // por último, para a próxima repetição nascer com os dados novos
    if (!id || changed.includes('status')) setStatus(key!, status);
    return key;
  };
  const submit = () => { if (save()) onClose(); };
  const close = async () => { if (!changed.length || await ask({ title: 'Sair sem salvar?', text: 'O que você mudou nesta tarefa vai se perder.', confirm: 'Descartar', danger: true })) onClose(); };
  const focus = () => { const key = id && !changed.length ? id : save(); if (key) { onClose(); go(`foco/${key}`); } };
  const toggleSub = (sub: string) => {
    const f = flip(sub); setD((o) => ({ ...o, ...f(o) }));
    // marcar passo vale na hora, sem depender do botão Salvar
    if (id && base.subtasks.some((s) => s.id === sub)) { update('tasks', id, f); setBase((o) => ({ ...o, ...f(o) })); }
  };

  return <Sheet open large onClose={close} onSubmit={submit} title={id ? 'Editar tarefa' : 'Nova tarefa'} footer={<>
    {id && <IconButton icon={Trash2} label="Excluir tarefa" className="tarefas-trash" onClick={() => { deleteTask(id); onClose(); }} />}
    <Button variant="soft" icon={Timer} onClick={focus} className="tarefas-focus" aria-label="Focar nesta tarefa">Focar<span> nesta tarefa</span></Button><Button type="submit">Salvar tarefa</Button></>}>
    <div className="tarefas-editor">
      <div className="stack">
        <div><TitleInput autoFocus={!id} value={d.title} placeholder="O que precisa ser feito?" maxLength={200} aria-invalid={error} onChange={(e) => { set({ title: e.target.value }); setError(false); }} />{error && <p className="field-error" role="alert">Dê um nome para a tarefa.</p>}</div>
        <Textarea aria-label="Notas" value={d.notes ?? ''} placeholder="Notas, links, detalhes" onChange={(e) => set({ notes: e.target.value || undefined })} />
        <FieldGroup label={d.subtasks.length ? `Subtarefas, ${d.subtasks.filter((s) => s.done).length} de ${d.subtasks.length}` : 'Subtarefas'}><Subtasks value={d.subtasks} onChange={(subtasks) => set({ subtasks })} onToggle={toggleSub} /></FieldGroup>
      </div>
      <div className="stack">
        <DueField due={d.due} time={d.dueTime} onChange={(p) => set(p.due ? p : { ...p, recurrence: undefined })} />
        <FieldGroup label="Prioridade"><Segmented label="Prioridade" options={PRIORITIES} value={d.priority} onChange={(priority) => set({ priority })} /></FieldGroup>
        <FieldGroup label="Situação"><Segmented label="Situação" options={STATUSES} value={d.status} onChange={(status) => set({ status })} /></FieldGroup>
        <ProjectField value={d.projectId} onChange={(projectId) => set({ projectId })} />
        <TagsField value={d.tags} onChange={(tags) => set({ tags })} />
        <EstimateField value={d.estimateMin} onChange={(estimateMin) => set({ estimateMin })} />
        <RepeatField value={d.recurrence} due={d.due} onChange={(recurrence) => set({ recurrence, due: d.due ?? (recurrence && today()) })} />
      </div>
    </div>
  </Sheet>;
}
