import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Plus, Search as SearchIcon, X } from 'lucide-react';
import { openQuick } from '@/app/overlay';
import { useSettings } from '@/lib/store';
import { cx, IconButton } from '@/ui';
import { buildIndex, forget, marks, recents, remember, search, snippet, termsOf, type Entry, type Group } from './busca';

function Hit({ text, terms }: { text: string; terms: string[] }) {
  let at = 0; const out = marks(text, terms).flatMap(([a, b]) => { const x = [text.slice(at, a), <mark key={a}>{text.slice(a, b)}</mark>]; at = b; return x; });
  return <>{out}{text.slice(at)}</>;
}

export default function Search({ text = '', onClose }: { text?: string; onClose: () => void }) {
  const [q, setQ] = useState(text); const [at, setAt] = useState(0); const [open, setOpen] = useState<string[]>([]); const [seen, setSeen] = useState(recents);
  const { hiddenModules } = useSettings(); const id = useId(); const box = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null); const dq = useDeferredValue(q);
  const index = useMemo(() => buildIndex(hiddenModules), [hiddenModules]);
  const terms = useMemo(() => termsOf(dq), [dq]);
  const groups = useMemo((): Group[] => {
    const all = (name: string, items: Entry[]): Group => ({ name, items, total: items.length });
    if (terms.length) return search(index, dq, open);
    const byKey = new Map(index.map((e) => [e.key, e])); const last = seen.map((k) => byKey.get(k)).filter((e): e is Entry => !!e);
    return [all('Recentes', last), all('Ações', index.filter((e) => e.group === 'Ações')), all('Ir para', index.filter((e) => e.group === 'Ir para'))].filter((g) => g.items.length);
  }, [index, dq, terms, open, seen]);
  const flat = groups.flatMap((g) => g.items.map((e) => ({ k: `${g.name}/${e.key}`, run: () => { remember(e.key); onClose(); e.open(); } })));
  if (dq.trim()) flat.push({ k: 'criar', run: () => openQuick('add', dq.trim()) });
  const cur = Math.min(at, flat.length - 1); const pos = new Map(flat.map((f, i) => [f.k, i])); const optId = (i: number) => `${id}o${i}`;
  useEffect(() => { box.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [cur, groups]);
  const type = (v: string) => { setQ(v); setAt(0); setOpen([]); box.current?.scrollTo(0, 0); };
  const opt = (i: number) => ({ id: optId(i), role: 'option' as const, 'aria-selected': i === cur, onPointerMove: () => { if (i !== cur) setAt(i); }, onClick: () => flat[i].run() });

  return <div className="cap-search">
    <div className="cap-q"><SearchIcon size={22} aria-hidden />
      <input data-first ref={input} type="text" role="combobox" aria-expanded aria-controls={`${id}l`} aria-activedescendant={flat.length ? optId(cur) : undefined} aria-autocomplete="list" aria-label="Buscar em tudo" placeholder="Buscar em tudo" value={q} enterKeyHint="go" autoComplete="off" autoCorrect="off" spellCheck={false}
        onChange={(e) => type(e.target.value)} onKeyDown={(e) => {
          const n = flat.length; if (!n || e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((cur + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((cur + n - 1) % n); }
          else if (e.key === 'Enter') { e.preventDefault(); flat[cur].run(); }
        }} />
      {q && <IconButton small icon={X} label="Limpar busca" onClick={() => { type(''); input.current?.focus(); }} />}
    </div>
    <div className="cap-results" ref={box} role="listbox" id={`${id}l`} aria-label="Resultados">
      {groups.map((g) => <div key={g.name} role="group" aria-labelledby={`${id}${g.name}`} className={cx('cap-group', !terms.length && g.name !== 'Recentes' && 'is-grid')}>
        <div className="cap-group-head"><h3 id={`${id}${g.name}`}>{g.name}</h3>
          {g.name === 'Recentes' && <button type="button" onClick={() => { forget(); setSeen([]); input.current?.focus(); }}>Limpar</button>}
          {g.total > g.items.length && <button type="button" onClick={() => { setOpen([...open, g.name]); input.current?.focus(); }}>Ver todos os {g.total}</button>}</div>
        {g.items.map((e) => { const i = pos.get(`${g.name}/${e.key}`)!; const sn = terms.length ? snippet(e, terms) : undefined; return <div key={e.key} {...opt(i)} className={cx('cap-row', `tone-${e.tone}`, e.done && 'is-done')}>
          <span className="cap-row-icon"><e.icon size={18} aria-hidden /></span>
          <span className="grow"><span className="cap-row-title"><Hit text={e.title} terms={terms} /></span>{sn && <span className="cap-row-sn"><Hit text={sn} terms={terms} /></span>}</span>
          {e.detail && <span className="cap-row-detail"><Hit text={e.detail} terms={terms} /></span>}
        </div>; })}
      </div>)}
      {terms.length > 0 && !groups.length && <p className="cap-none">Nada com “{dq.trim()}” por aqui.</p>}
      {pos.has('criar') && <div {...opt(pos.get('criar')!)} className="cap-row cap-create tone-sol"><span className="cap-row-icon"><Plus size={18} aria-hidden /></span><span className="grow cap-row-title">Adicionar “{dq.trim()}”</span></div>}
    </div>
    <p className="cap-keys" aria-hidden><kbd>↑</kbd><kbd>↓</kbd> para escolher <kbd>Enter</kbd> para abrir <kbd>Esc</kbd> para fechar</p>
  </div>;
}
