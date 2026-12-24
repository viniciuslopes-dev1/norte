import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { cap, fmt, plural, today } from '@/lib/dates';
import type { MediaItem } from '@/lib/types';
import { Bar, Button, IconButton } from '@/ui';
import { TYPES } from './meta';

const KEY = 'norte:biblioteca:metas';
type Goals = Record<string, number>;
const load = (): Goals => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

export function Year({ media }: { media: MediaItem[] }) {
  const now = Number(today().slice(0, 4)); const [year, setYear] = useState(now); const [goals, setGoals] = useState(load);
  const { done, months, types, first } = useMemo(() => {
    const all = media.filter((m) => m.status === 'terminei' && m.finishedOn); const done = all.filter((m) => m.finishedOn!.startsWith(`${year}-`));
    return { done, first: Math.min(now, ...all.map((m) => Number(m.finishedOn!.slice(0, 4)))),
      months: Array.from({ length: 12 }, (_, i) => done.filter((m) => Number(m.finishedOn!.slice(5, 7)) === i + 1).sort((a, b) => a.finishedOn!.localeCompare(b.finishedOn!))),
      types: TYPES.map((t) => ({ ...t, n: done.filter((m) => m.type === t.id).length })).filter((t) => t.n) };
  }, [media, year, now]);
  const max = Math.max(3, ...months.map((m) => m.length)); const books = done.filter((m) => m.type === 'livro'); const goal = goals[year] ?? 0;
  const setGoal = (n: number) => { const g = { ...goals, [year]: Math.max(0, Math.min(365, n)) }; setGoals(g); try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* vale até fechar */ } };
  return <section className="bib-year" aria-label={`Números de ${year}`}>
    <div className="bib-year-h"><h2>{year}</h2><IconButton icon={ChevronLeft} label="Ano anterior" disabled={year <= first} onClick={() => setYear(year - 1)} /><IconButton icon={ChevronRight} label="Próximo ano" disabled={year >= now} onClick={() => setYear(year + 1)} /></div>
    <p className="bib-total"><strong className="num">{done.length}</strong> {done.length === 1 ? 'terminado' : 'terminados'}</p>
    {!!types.length && <ul className="bib-bytype">{types.map((t) => <li key={t.id}><t.icon size={18} aria-hidden />{t.n === 1 ? t.label : t.many}<b className="num">{t.n}</b></li>)}</ul>}
    <ol className="bib-months" aria-label="Terminados por mês">{months.map((l, i) => { const d = new Date(year, i, 1); return <li key={i} aria-label={`${cap(fmt(d, 'MMMM'))}: ${l.length}`} title={l.map((m) => m.title).join('\n') || undefined}>
      <span style={{ height: `${max * 11}px` }}>{l.map((m) => <i key={m.id} className={`tone-${m.tone}`} style={{ height: `${100 / max}%` }} />)}</span><small aria-hidden data-now={year === now && i === Number(today().slice(5, 7)) - 1 || undefined}>{fmt(d, 'MMMMM')}</small></li>; })}</ol>
    <div className="bib-goal"><h3>Meta de livros</h3>{goal > 0 ? <>
      <div className="bib-goal-n"><p className="num"><strong>{books.length}</strong> de {plural(goal, 'livro', 'livros')}</p><IconButton icon={Minus} label="Diminuir a meta" onClick={() => setGoal(goal - 1)} /><IconButton icon={Plus} label="Aumentar a meta" onClick={() => setGoal(goal + 1)} /></div>
      {goal <= 60 ? <div className="bib-slots" role="img" aria-label={`${books.length} de ${goal} livros lidos`}>{Array.from({ length: goal }, (_, i) => <i key={i} className={books[i] && `is-on tone-${books[i].tone}`} />)}</div> : <Bar value={books.length / goal} label="Meta de livros" />}
      <p className="small muted">{books.length >= goal ? 'Meta batida.' : goal - books.length === 1 ? 'Falta 1.' : `Faltam ${goal - books.length}.`}</p>
    </> : <><p className="small muted">{year === now ? 'Quantos livros você quer ler neste ano?' : 'Sem meta neste ano.'}</p><div className="row wrap">{[6, 12, 24].map((n) => <Button key={n} small variant="soft" onClick={() => setGoal(n)}>{n} livros</Button>)}</div></>}</div>
  </section>;
}
