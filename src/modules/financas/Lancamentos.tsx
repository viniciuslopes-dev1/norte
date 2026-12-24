import { useMemo, useState } from 'react';
import { fmt, fold, relDay } from '@/lib/dates';
import type { Transaction, TxCategory } from '@/lib/types';
import { Button, Chip, Empty, SearchInput } from '@/ui';
import { CAT_LABEL, groupByDay } from './calc';
import { CatChips, CatIcon, useMoney } from './parts';

export function Lancamentos({ all, txs, monthName, cat, setCat, onNew, onEdit }: { all: Transaction[]; txs: Transaction[]; monthName: string; cat?: TxCategory; setCat: (c?: TxCategory) => void; onNew: () => void; onEdit: (t: Transaction) => void }) {
  const m = useMoney(); const [q, setQ] = useState(''); const [every, setEvery] = useState(false); const [max, setMax] = useState(150);
  const wide = every && !!q.trim(); const src = wide ? all : txs;
  const cats = useMemo(() => { const s = new Set(src.map((t) => t.category)); if (cat) s.add(cat); return (Object.keys(CAT_LABEL) as TxCategory[]).filter((c) => s.has(c)); }, [src, cat]);
  const found = useMemo(() => { const f = fold(q.trim()); return src.filter((t) => (!cat || t.category === cat) && (!f || fold(`${t.title} ${t.account ?? ''} ${CAT_LABEL[t.category]}`).includes(f))); }, [src, q, cat]);
  const days = useMemo(() => groupByDay([...found].sort((a, b) => b.day.localeCompare(a.day)).slice(0, max)), [found, max]);
  if (!all.length) return <Empty title="Comece pelo último gasto" action={<Button onClick={onNew}>Lançar agora</Button>}>Um café já serve. Em poucos dias você enxerga para onde o dinheiro vai.</Empty>;
  return <>
    <div className="fin-filter">
      <SearchInput value={q} onChange={setQ} placeholder="Buscar lançamento" />
      {(q.trim() || cats.length > 1 || cat) && <div className="hscroll">
        {q.trim() && <Chip active={every} onClick={() => setEvery(!every)}>Todos os meses</Chip>}
        <CatChips className="fin-chips-line" options={cats} value={cat} onChange={(c) => setCat(c === cat ? undefined : c)} />
      </div>}
    </div>
    {!days.length && (txs.length || wide ? <Empty title="Nada com esse filtro" action={q.trim() && !every ? <Button variant="soft" onClick={() => setEvery(true)}>Buscar em todos os meses</Button> : <Button variant="soft" onClick={() => { setQ(''); setCat(undefined); }}>Limpar filtro</Button>} />
      : <Empty title={`Nada lançado em ${monthName}`} action={<Button onClick={onNew}>Lançar agora</Button>} />)}
    {days.map((d) => <section key={d.day} className="fin-day">
      <h3>{relDay(d.day)}<span>{fmt(d.day, /^(Hoje|Ontem|Amanhã)/.test(relDay(d.day)) ? "d 'de' MMM" : 'EEEE')}</span>{d.items.length > 1 && <b className="num">{m(d.net)}</b>}</h3>
      <ul className="items">{d.items.map((t) => <li key={t.id}><button type="button" className="item fin-row" onClick={() => onEdit(t)}>
        <CatIcon category={t.category} /><span className="item-main"><span className="item-title">{t.title}</span><span className="item-sub">{[CAT_LABEL[t.category], t.account].filter(Boolean).join(', ')}</span></span>
        <span className={`num fin-val is-${t.kind}`}><span className="sr">{t.kind === 'entrada' ? 'Entrada de ' : 'Saída de '}</span>{t.kind === 'entrada' && '+ '}{m(t.cents)}</span>
      </button></li>)}</ul>
    </section>)}
    {found.length > max && <Button variant="soft" block onClick={() => setMax(max + 150)}>Mostrar mais</Button>}
  </>;
}
