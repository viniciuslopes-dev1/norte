import { useState } from 'react';
import { Archive, ArchiveRestore, ChevronDown, Layers, Plus, Trash2 } from 'lucide-react';
import { go } from '@/lib/router';
import { getAll, update } from '@/lib/store';
import { TONES, type Project, type Task, type Tone } from '@/lib/types';
import { Bar, Button, Chip, Dot, FieldGroup, Sheet, TitleInput, TonePicker } from '@/ui';
import { archiveProject, deleteProject, newProject, PRIORITIES, type Filters } from './model';

export interface Progress { open: number; done: number }
interface PanelProps { projects: Project[]; progress: Map<string, Progress>; openCount: number; tags: string[]; filters: Filters; setFilters: (f: Partial<Filters>) => void; onNew: () => void; onPick?: () => void }
/** Projetos e filtros: coluna fixa no computador, folha no celular. */
export function Panel({ projects, progress, openCount, tags, filters: f, setFilters, onNew, onPick }: PanelProps) {
  const [old, setOld] = useState(false);
  const pick = (id?: string) => { go(id ? `tarefas/projeto-${id}` : 'tarefas'); onPick?.(); };
  const item = (p: Project) => { const g = progress.get(p.id) ?? { open: 0, done: 0 }; const all = g.open + g.done; return <li key={p.id}><button type="button" className={`tarefas-proj tone-${p.tone}`} aria-current={f.projectId === p.id || undefined} onClick={() => pick(p.id)}><Dot tone={p.tone} /><span className="grow trunc">{p.name}</span><span className="num" title="Tarefas abertas">{g.open}</span>{all > 0 && <Bar tone={p.tone} value={g.done / all} label={`${g.done} de ${all} concluídas em ${p.name}`} />}</button></li>; };
  const active = projects.filter((p) => !p.archived); const archived = projects.filter((p) => p.archived);
  return <div className="tarefas-panel">
    <section><h2>Projetos</h2><ul>
      <li><button type="button" className="tarefas-proj" aria-current={!f.projectId || undefined} onClick={() => pick()}><Layers size={16} aria-hidden /><span className="grow">Todas as tarefas</span><span className="num">{openCount}</span></button></li>
      {active.map(item)}
      <li><button type="button" className="tarefas-proj is-new" onClick={onNew}><Plus size={16} aria-hidden />Novo projeto</button></li>
    </ul>
    {archived.length > 0 && <><button type="button" className="tarefas-fold is-small" aria-expanded={old} onClick={() => setOld(!old)}><ChevronDown size={16} aria-hidden />Arquivados<span className="num">{archived.length}</span></button>{old && <ul>{archived.map(item)}</ul>}</>}
    </section>
    <section><h2>Prioridade</h2><div className="row wrap">{PRIORITIES.map((p) => <Chip key={p.value} tone={p.tone} active={f.priority === p.value} onClick={() => setFilters({ priority: f.priority === p.value ? undefined : p.value })}>{p.label}</Chip>)}</div></section>
    {tags.length > 0 && <section><h2>Etiquetas</h2><div className="row wrap">{tags.map((t) => <Chip key={t} active={f.tag === t} onClick={() => setFilters({ tag: f.tag === t ? undefined : t })}>{t}</Chip>)}</div></section>}
  </div>;
}

/** Tom ainda não usado, para projetos novos nascerem diferentes. */
export const freshTone = (): Tone => { const used = getAll('projects').map((p) => p.tone); return TONES.find((t) => !used.includes(t.id))?.id ?? 'anil'; };

export function ProjectEditor({ project, onClose }: { project?: Project; onClose: () => void }) {
  const [name, setName] = useState(project?.name ?? ''); const [tone, setTone] = useState<Tone>(() => project?.tone ?? freshTone());
  const save = () => {
    const n = name.trim(); if (!n) return;
    if (project) update('projects', project.id, { name: n, tone }); else go(`tarefas/projeto-${newProject(n, tone).id}`);
    onClose();
  };
  return <Sheet open onClose={onClose} onSubmit={save} title={project ? 'Editar projeto' : 'Novo projeto'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={!name.trim()}>Salvar projeto</Button></>}>
    <TitleInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do projeto" maxLength={60} />
    <FieldGroup label="Cor"><TonePicker value={tone} onChange={setTone} /></FieldGroup>
    {project && <div className="row wrap">
      <Button small variant="ghost" icon={project.archived ? ArchiveRestore : Archive} onClick={() => { archiveProject(project, !project.archived); onClose(); }}>{project.archived ? 'Desarquivar' : 'Arquivar'}</Button>
      <Button small variant="danger" icon={Trash2} onClick={() => { deleteProject(project); go('tarefas', true); onClose(); }}>Excluir projeto</Button>
    </div>}
  </Sheet>;
}
export function progressOf(tasks: Task[]) {
  const m = new Map<string, Progress>();
  for (const t of tasks) if (t.projectId) { const g = m.get(t.projectId) ?? { open: 0, done: 0 }; g[t.status === 'done' ? 'done' : 'open']++; m.set(t.projectId, g); }
  return m;
}
