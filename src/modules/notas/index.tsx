import { useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { fold } from '@/lib/dates';
import { go } from '@/lib/router';
import { getAll, getDoc, remove, uid, update, useCollection } from '@/lib/store';
import type { Note } from '@/lib/types';
import { Button, Chip, Empty, Field, IconButton, Input, Menu, SearchInput, Sheet, toast } from '@/ui';
import { Editor, Templates } from './Editor';
import { matches, newNote, sortNotes, TRASH_DAYS } from './notes';
import { Trash } from './Trash';
import { facets, Rows, Wall } from './Wall';
import './notas.css';

const mq = matchMedia('(min-width: 900px)');
const useWide = () => useSyncExternalStore((f) => { mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, () => mq.matches);
type Filter = { by: 'caderno' | 'etiqueta'; value: string } | null;

export default function View({ param }: { param?: string }) {
  const all = useCollection('notes'); const wide = useWide();
  const [q, setQ] = useState(''); const [filter, setFilter] = useState<Filter>(null); const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState(uid);
  // o rascunho mantém o id ao virar nota, para o cursor não se perder; ao pedir outra nota nova, troca
  useLayoutEffect(() => { if (param === 'nova') setDraft((d) => (getDoc('notes', d) ? uid() : d)); }, [param]);
  // dá tempo de a sincronização trazer o que foi restaurado em outro aparelho antes de apagar de vez
  useEffect(() => { const t = setTimeout(() => { const old = getAll('notes').filter((n) => n.trashedAt && Date.now() - n.trashedAt > TRASH_DAYS * 864e5); if (old.length) remove('notes', old.map((n) => n.id)); }, 15_000); return () => clearTimeout(t); }, []);

  const { live, trashed } = useMemo(() => ({ live: sortNotes(all.filter((n) => !n.trashedAt)), trashed: all.filter((n) => n.trashedAt) }), [all]);
  const { notebooks, tags } = useMemo(() => facets(live), [live]);
  const active = filter && (filter.by === 'caderno' ? notebooks : tags).some(([v]) => v === filter.value) ? filter : null;
  const terms = useMemo(() => fold(q).split(/\s+/).filter(Boolean), [q]);
  const shown = useMemo(() => live.filter((n) => (!active || (active.by === 'caderno' ? n.notebook === active.value : n.tags.includes(active.value))) && matches(n, terms)), [live, active, terms]);
  const defaults = useMemo<Partial<Note>>(() => (active?.by === 'caderno' ? { notebook: active.value } : active ? { tags: [active.value] } : {}), [active]);
  const back = useCallback(() => go(getDoc('notes', param ?? '')?.trashedAt ? 'notas/lixeira' : 'notas', true), [param]);

  if (param === 'lixeira') return <Trash notes={trashed} />;
  const isNew = param === 'nova'; const id = isNew ? draft : param; const found = isNew || all.some((n) => n.id === id);
  const open = !!id; const add = () => go('notas/nova');

  const chip = (by: 'caderno' | 'etiqueta', [v, n]: [string, number]) => { const on = active?.by === by && active.value === v; return <Chip key={by + v} active={on} onClick={() => setFilter(on ? null : { by, value: v })}>{by === 'etiqueta' && '#'}{v}<span className="num nt-n">{n}</span></Chip>; };
  const filters = (notebooks.length > 0 || tags.length > 0) && <div className="hscroll nt-filters" role="group" aria-label="Filtrar por caderno ou etiqueta"><Chip active={!active} onClick={() => setFilter(null)}>Todas</Chip>{notebooks.map((b) => chip('caderno', b))}{tags.map((t) => chip('etiqueta', t))}</div>;
  const menu = <Menu small={false} items={[
    active?.by === 'caderno' && { label: `Renomear ${active.value}`, icon: Pencil, onClick: () => setRenaming(active.value) },
    { label: trashed.length ? `Lixeira (${trashed.length})` : 'Lixeira', icon: Trash2, onClick: () => go('notas/lixeira') },
  ]} />;
  const none = <Empty title="Nenhuma nota encontrada" action={<Button variant="soft" onClick={() => { setQ(''); setFilter(null); }}>Ver todas as notas</Button>}>{q ? `Nada combina com "${q}". Tente outra palavra.` : 'Este filtro está vazio.'}</Empty>;
  const split = open && wide;

  return <div className={split ? 'nt-split' : undefined}>
    <div className={split ? 'nt-side' : 'page nt-mural'} inert={open && !wide}>
      <header className="page-head"><h1>Notas</h1><div className="page-actions">{split ? <IconButton icon={Plus} label="Nova nota" className="nt-add" onClick={add} /> : <Button icon={Plus} onClick={add}>Nova nota</Button>}{menu}</div></header>
      {live.length > 0 && <div className="nt-find"><SearchInput value={q} onChange={setQ} placeholder="Buscar nas notas" />{filters}</div>}
      {!live.length ? (split ? <p className="muted">Suas notas aparecem aqui.</p> : <div className="nt-empty"><div><h2>Tire da cabeça, ponha no mural</h2><p>Ideia solta, ata de reunião, senha do portão. Cada nota ganha uma cor e um lugar.</p></div><Templates onPick={(t) => (t.id === 'branco' ? add() : go(`notas/${newNote({ ...t.build(), tone: t.tone }).id}`))} /></div>)
        : !shown.length ? none : split ? <Rows notes={shown} current={id!} /> : <Wall notes={shown} terms={terms} />}
    </div>
    {open && (found ? <Editor key={id} id={id!} isNew={isNew} defaults={defaults} wide={wide} onBack={back} />
      : <div className="nt-ed nt-gone"><Empty title="Esta nota não está aqui" action={<Button onClick={back}>Voltar ao mural</Button>}>Ela pode ter sido apagada, ou ainda não chegou a este aparelho.</Empty></div>)}
    {renaming !== null && <Rename name={renaming} onClose={() => setRenaming(null)} onDone={(v) => setFilter({ by: 'caderno', value: v })} />}
  </div>;
}

function Rename({ name, onClose, onDone }: { name: string; onClose: () => void; onDone: (v: string) => void }) {
  const [v, setV] = useState(name);
  const save = () => {
    const to = v.trim().slice(0, 60); if (!to) return;
    if (to !== name) { for (const n of getAll('notes')) if (n.notebook === name) update('notes', n.id, { notebook: to }); onDone(to); toast('Caderno renomeado'); }
    onClose();
  };
  return <Sheet open title="Renomear caderno" onClose={onClose} onSubmit={save} footer={<Button type="submit" disabled={!v.trim()}>Salvar nome</Button>}><Field label="Nome do caderno" hint="Vale para todas as notas dele. Usar o nome de outro caderno junta os dois."><Input autoFocus value={v} onChange={(e) => setV(e.target.value)} /></Field></Sheet>;
}
