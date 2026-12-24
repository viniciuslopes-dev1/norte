import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { openTask } from '@/app/overlay';
import { newTask } from '@/lib/actions';
import { plural, shiftDay, toDay, today, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { getDoc, useCollection } from '@/lib/store';
import type { Project } from '@/lib/types';
import { Button, Chip, cx, Dot, Empty, IconButton, Menu, Page, SearchInput, Segmented, Sheet, toast } from '@/ui';
import { archiveProject, deleteProject, filterTasks, PRIORITIES, type Filters } from './model';
import { Panel, progressOf, ProjectEditor } from './Projects';
import { BoardView, ListView, MatrixView } from './views';
import './tarefas.css';

type Mode = 'lista' | 'quadro' | 'matriz';
const MODES: { value: Mode; label: string }[] = [{ value: 'lista', label: 'Lista' }, { value: 'quadro', label: 'Quadro' }, { value: 'matriz', label: 'Matriz' }];
const MODE_KEY = 'norte:tarefas-visao';
const savedMode = (): Mode => { try { const m = localStorage.getItem(MODE_KEY); return MODES.find((x) => x.value === m)?.value ?? 'lista'; } catch { return 'lista'; } };

const NONE = new Map<string, Project>();
type When = 'hoje' | 'amanha' | 'sem';
const WHENS: { id: When; label: string }[] = [{ id: 'hoje', label: 'Hoje' }, { id: 'amanha', label: 'Amanhã' }, { id: 'sem', label: 'Sem data' }];

export default function View({ param }: { param?: string }) {
  const tasks = useCollection('tasks'); const allProjects = useCollection('projects'); const day = toDay(useNow());
  const [mode, setMode] = useState<Mode>(savedMode); const [local, setLocal] = useState<Omit<Filters, 'projectId'>>({ q: '' });
  const [panel, setPanel] = useState(false); const [searching, setSearching] = useState(false); const [editing, setEditing] = useState<Project | 'novo'>();
  const input = useRef<HTMLInputElement>(null);

  const projects = useMemo(() => [...allProjects].sort((a, b) => a.order - b.order), [allProjects]);
  const byId = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const project = param?.startsWith('projeto-') ? byId.get(param.slice(8)) : undefined;

  useEffect(() => {
    if (!param || project) return;
    if (param === 'novo') openTask({});
    else if (param.startsWith('projeto-')) { if (getDoc('projects', param.slice(8))) return; }
    else if (getDoc('tasks', param)) openTask({ id: param });
    else toast('Essa tarefa não existe mais');
    go('tarefas', true);
  }, [param, project]);

  const filters: Filters = { ...local, projectId: project?.id };
  const shown = useMemo(() => filterTasks(tasks, { ...local, projectId: project?.id }, byId), [tasks, local, project?.id, byId]);
  const progress = useMemo(() => progressOf(tasks), [tasks]);
  const tags = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [tasks]);
  const count = useMemo(() => {
    const open = tasks.filter((t) => t.status !== 'done'); const mine = project ? open.filter((t) => t.projectId === project.id) : open;
    return { open: open.length, mine: mine.length, now: mine.filter((t) => t.due === day).length, late: mine.filter((t) => t.due && t.due < day).length, doing: mine.filter((t) => t.status === 'doing').length };
  }, [tasks, project, day]);

  const setFilters = (f: Partial<Filters>) => setLocal((o) => ({ ...o, ...f }));
  const clear = () => { setLocal({ q: '' }); setSearching(false); };
  const changeMode = (m: Mode) => { setMode(m); try { localStorage.setItem(MODE_KEY, m); } catch { /* sem armazenamento */ } };
  const filtering = !!(local.q || local.tag || local.priority);
  const panelProps = { projects, progress, openCount: count.open, tags, filters, setFilters, onNew: () => { setPanel(false); setEditing('novo'); } };
  // dentro de um projeto, repetir o nome dele em cada linha é ruído
  const views = { tasks: shown, projects: project ? NONE : byId, day };

  return <Page className="tarefas">
    <Hero project={project} count={count} done={project ? progress.get(project.id)?.done ?? 0 : 0} filters={filters} onAdd={() => local.q && setFilters({ q: '' })} onEdit={() => setEditing(project)} inputRef={input} />
    <div className="tarefas-body">
      <aside><Panel {...panelProps} /></aside>
      <div className="tarefas-main">
        <div className="hscroll tarefas-chips">
          <Chip active={!project} onClick={() => go('tarefas')}>Todas</Chip>
          {projects.filter((p) => !p.archived || p.id === project?.id).map((p) => <Chip key={p.id} tone={p.tone} active={project?.id === p.id} onClick={() => go(`tarefas/projeto-${p.id}`)}><Dot tone={p.tone} />{p.name}</Chip>)}
          <Chip onClick={() => setEditing('novo')}><Plus size={16} aria-hidden />Projeto</Chip>
        </div>
        <div className="tarefas-tools">
          <Segmented label="Visão" options={MODES} value={mode} onChange={changeMode} />
          <div className="tarefas-tools-m row end">
            <IconButton icon={Search} label="Buscar tarefas" aria-pressed={searching} onClick={() => { if (searching) setFilters({ q: '' }); setSearching(!searching); }} />
            <IconButton icon={SlidersHorizontal} label="Projetos e filtros" aria-pressed={!!(local.tag || local.priority)} onClick={() => setPanel(true)} />
          </div>
          <div className={cx('tarefas-search', searching && 'is-open')}><SearchInput value={local.q} onChange={(q) => setFilters({ q })} placeholder="Buscar tarefas" /></div>
        </div>
        {(local.tag || local.priority) && <div className="row wrap tarefas-active">
          {local.priority && <Chip active tone={PRIORITIES[local.priority - 1].tone} aria-label="Tirar filtro de prioridade" onClick={() => setFilters({ priority: undefined })}>Prioridade {PRIORITIES[local.priority - 1].label.toLowerCase()}<X size={14} aria-hidden /></Chip>}
          {local.tag && <Chip active aria-label={`Tirar filtro ${local.tag}`} onClick={() => setFilters({ tag: undefined })}>#{local.tag}<X size={14} aria-hidden /></Chip>}
        </div>}
        {shown.length === 0
          ? filtering ? <Empty title="Nada com esses filtros" action={<Button variant="soft" onClick={clear}>Limpar filtros</Button>}>Tente outra palavra ou tire um filtro.</Empty>
            : <Empty title={project ? 'Projeto pronto para começar' : 'O que você quer tirar da cabeça?'} action={<Button onClick={() => input.current?.focus()}>Escrever a primeira</Button>}>{project ? 'Quebre em passos pequenos. O primeiro pode ser hoje.' : 'Anote uma tarefa por linha. Prazo e projeto você ajusta depois.'}</Empty>
          : mode === 'lista' ? <ListView key={project?.id} {...views} /> : mode === 'quadro' ? <BoardView {...views} /> : <MatrixView {...views} />}
      </div>
    </div>
    <Sheet open={panel} onClose={() => setPanel(false)} title="Projetos e filtros"><Panel {...panelProps} onPick={() => setPanel(false)} /></Sheet>
    {editing && <ProjectEditor project={editing === 'novo' ? undefined : editing} onClose={() => setEditing(undefined)} />}
  </Page>;
}

interface HeroProps { project?: Project; count: { mine: number; now: number; late: number; doing: number }; done: number; filters: Filters; onAdd: () => void; onEdit: () => void; inputRef: React.RefObject<HTMLInputElement | null> }
function Hero({ project: p, count, done, filters, onAdd, onEdit, inputRef }: HeroProps) {
  const [title, setTitle] = useState(''); const [when, setWhen] = useState<When>('hoje');
  const add = () => {
    const t = title.trim(); inputRef.current?.focus(); if (!t) return;
    newTask({ title: t, due: when === 'sem' ? undefined : when === 'hoje' ? today() : shiftDay(today(), 1), projectId: p?.id, priority: filters.priority ?? 3, tags: filters.tag ? [filters.tag] : [] });
    setTitle(''); onAdd();
  };
  const sub = [count.late > 0 && plural(count.late, 'atrasada', 'atrasadas'), count.doing > 0 && `${count.doing} em andamento`].filter(Boolean).join(' e ');
  const total = count.mine + done;
  return <header className={cx('tarefas-hero', p && `is-project tone-${p.tone}`)}>
    <div className="tarefas-hero-text">
      <div className="row"><h1>{p?.name ?? 'Tarefas'}</h1>{p && <Menu label="Opções do projeto" small={false} items={[
        { label: 'Editar projeto', icon: Pencil, onClick: onEdit },
        { label: p.archived ? 'Desarquivar' : 'Arquivar', icon: p.archived ? ArchiveRestore : Archive, onClick: () => archiveProject(p, !p.archived) },
        { label: 'Excluir projeto', icon: Trash2, danger: true, onClick: () => { deleteProject(p); go('tarefas', true); } },
      ]} />}</div>
      <p><b className="num">{p ? count.mine : count.now}</b><span>{p ? (count.mine === 1 ? 'aberta' : 'abertas') : 'para hoje'}{sub && <small>{sub}</small>}</span></p>
      {p && total > 0 && <div className="tarefas-hero-bar" role="progressbar" aria-label="Progresso do projeto" aria-valuenow={Math.round((done / total) * 100)} aria-valuemin={0} aria-valuemax={100}><i><u style={{ width: `${(done / total) * 100}%` }} /></i><span className="num">{done} de {total} concluídas</span></div>}
    </div>
    <form className="tarefas-quick" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <div><input ref={inputRef} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Escreva uma tarefa e tecle Enter" aria-label="Nova tarefa" enterKeyHint="done" autoComplete="off" /><button type="submit" aria-label="Adicionar tarefa"><Plus size={22} aria-hidden /></button></div>
      <div className="row" role="group" aria-label="Prazo da nova tarefa">{WHENS.map((w) => <button type="button" key={w.id} aria-pressed={when === w.id} onClick={() => setWhen(w.id)}>{w.label}</button>)}<button type="button" className="end" onClick={() => { openTask({ defaults: { title: title.trim(), projectId: p?.id, due: when === 'sem' ? undefined : when === 'hoje' ? today() : shiftDay(today(), 1) } }); setTitle(''); }}>Detalhar</button></div>
    </form>
  </header>;
}
