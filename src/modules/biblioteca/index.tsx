import { useMemo, useState } from 'react';
import { Dices, Plus } from 'lucide-react';
import { go } from '@/lib/router';
import { useCollection } from '@/lib/store';
import type { MediaItem } from '@/lib/types';
import { Button, Chip, Page, SearchInput, Segmented, Select } from '@/ui';
import { Cover, Spine } from './Cover';
import { CreateSheet } from './Create';
import { Detail } from './Detail';
import { search, STATUS, typeOf, TYPES, type MediaType, type Sort, type Status } from './meta';
import { FinishSheet, Progress } from './parts';
import { PickSheet } from './Pick';
import { Year } from './Year';
import './biblioteca.css';

export default function View({ param }: { param?: string }) {
  return param && param !== 'novo' ? <Detail id={param} /> : <Home creating={param === 'novo'} />;
}
const open = (m: MediaItem) => go(`biblioteca/${m.id}`);

function Home({ creating }: { creating: boolean }) {
  const media = useCollection('media');
  const [q, setQ] = useState(''); const [type, setType] = useState<MediaType | ''>(''); const [status, setStatus] = useState<Status | ''>(''); const [sort, setSort] = useState<Sort>('recentes');
  const [picking, setPicking] = useState(false); const [finishId, setFinishId] = useState<string>(); const [newType, setNewType] = useState<MediaType>('livro');
  const add = (t: MediaType = type || 'livro') => { setNewType(t); go('biblioteca/novo'); };
  const found = useMemo(() => search(media, q, type, sort), [media, q, type, sort]);
  const filtering = !!(q.trim() || type || status);
  const shelves = STATUS.filter((s) => (status ? s.value === status : s.value !== 'andamento' || filtering)).map((s) => ({ ...s, list: found.filter((m) => m.status === s.value) })).filter((s) => s.list.length);
  const queue = useMemo(() => media.filter((m) => m.status === 'quero'), [media]);
  const kinds = TYPES.filter((t) => t.id === type || media.some((m) => m.type === t.id));
  const finishing = media.find((m) => m.id === finishId);

  return <Page title="Biblioteca" className="bib" actions={media.length > 0 && <Button icon={Plus} onClick={() => add()}>Adicionar</Button>}>
    {!media.length ? <Start onAdd={add} /> : <div className="bib-home">
      <div className="bib-main">
        <Current media={media} queue={queue.length} onFinish={setFinishId} onPick={() => setPicking(true)} />
        <section className="bib-shelves" aria-labelledby="bib-estante">
          <div className="bib-filters"><h2 id="bib-estante">Estante</h2><SearchInput value={q} onChange={setQ} placeholder="Buscar na estante" />
            <Select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="recentes">Recentes</option><option value="titulo">Título</option><option value="autor">Autor</option><option value="nota">Nota</option></Select></div>
          <Segmented label="Situação" value={status} onChange={setStatus} options={[{ value: '' as const, label: 'Tudo' }, ...STATUS]} />
          {kinds.length > 1 && <div className="hscroll">{kinds.map((t) => <Chip key={t.id} active={type === t.id} onClick={() => setType(type === t.id ? '' : t.id)}><t.icon size={16} aria-hidden />{t.many}</Chip>)}</div>}
          {shelves.map((s) => <div key={s.value} className="bib-group"><h3>{s.label} <span className="num">{s.list.length}</span></h3>
            <ul className="bib-shelf">{s.list.map((m) => <li key={m.id}>{s.value === 'terminei' || s.value === 'larguei' ? <Spine item={m} onClick={() => open(m)} />
              : <button type="button" className="bib-pull" title={m.title} aria-label={`${m.title}, ${typeOf(m.type).label.toLowerCase()}`} onClick={() => open(m)}><Cover item={m} /></button>}</li>)}
              {s.value === 'quero' && !q && <li><button type="button" className="bib-slot" aria-label="Pôr mais um na fila" onClick={() => add()}><Plus size={24} aria-hidden /></button></li>}</ul></div>)}
          {!shelves.length && (filtering ? <div className="bib-none"><p>Nada na estante com esse filtro.</p><Button small variant="soft" onClick={() => { setQ(''); setType(''); setStatus(''); }}>Limpar filtros</Button></div>
            : <div className="bib-none"><p>A fila está livre. Guarde aqui a próxima indicação que ouvir.</p><Button small variant="soft" onClick={() => add()}>Adicionar à fila</Button></div>)}
        </section>
      </div>
      <Year media={media} />
    </div>}
    {creating && <CreateSheet initial={newType} onClose={() => go('biblioteca', true)} onFinished={setFinishId} />}
    {picking && <PickSheet onClose={() => setPicking(false)} />}
    {finishing && <FinishSheet item={finishing} onClose={() => setFinishId(undefined)} />}
  </Page>;
}

/** Vitrine: uma faixa só, com cada item em andamento de pé sobre a mesma prateleira. */
function Current({ media, queue, onFinish, onPick }: { media: MediaItem[]; queue: number; onFinish: (id: string) => void; onPick: () => void }) {
  const [all, setAll] = useState(false);
  const list = useMemo(() => media.filter((m) => m.status === 'andamento').reverse(), [media]); const shown = all ? list : list.slice(0, 4);
  return <section aria-labelledby="bib-agora"><h2 id="bib-agora" className={list.length ? 'bib-h' : 'sr'}>Em andamento</h2>
    {!!list.length && <ul className="bib-wip">{shown.map((m) => <li key={m.id} className={`tone-${m.tone}`}>
      <button type="button" className="bib-pull" aria-hidden tabIndex={-1} onClick={() => open(m)}><Cover item={m} /></button>
      <div className="bib-wip-b"><h3><a href={`#biblioteca/${encodeURIComponent(m.id)}`}>{m.title}</a></h3><p>{m.author || typeOf(m.type).label}</p>
        <Progress item={m} onFinish={() => onFinish(m.id)}><button type="button" className="bib-end" onClick={() => onFinish(m.id)}>Terminei</button></Progress></div>
    </li>)}</ul>}
    {list.length > 4 && <Button small variant="ghost" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Mostrar mais ${list.length - 4}`}</Button>}
    {queue > 0 && <button type="button" className="bib-dice" onClick={onPick}><Dices size={26} aria-hidden /><span><b>O que eu vejo agora?</b><small>{queue === 1 ? 'Há 1 na fila' : `Sorteie entre ${queue} da fila`}</small></span></button>}
  </section>;
}

const START: [MediaType, MediaItem['tone']][] = [['livro', 'anil'], ['filme', 'coral'], ['serie', 'uva'], ['curso', 'folha'], ['jogo', 'sol'], ['artigo', 'ceu']];
function Start({ onAdd }: { onAdd: (t: MediaType) => void }) {
  return <div className="bib-start"><h2>O que vai ser o primeiro da estante?</h2><p className="muted">Aquele livro que te indicaram, o filme que ficou para depois, o curso parado na aula 3. Escolha um e escreva só o nome.</p>
    <ul className="bib-shelf">{START.map(([t, tone]) => <li key={t}><button type="button" className="bib-pull" aria-label={`Adicionar ${typeOf(t).label.toLowerCase()}`} onClick={() => onAdd(t)}><Cover item={{ type: t, title: typeOf(t).label, tone }} /></button></li>)}</ul></div>;
}
