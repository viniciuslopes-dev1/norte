import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Notebook, Pin } from 'lucide-react';
import type { Note } from '@/lib/types';
import { cx } from '@/ui';
import { Markdown } from './markdown';
import { byName, editedLabel, excerpt, nameOf, plainLines } from './notes';

/** Cadernos e etiquetas em uso, com contagem. */
export function facets(notes: Note[]) {
  const b = new Map<string, number>(); const t = new Map<string, number>();
  for (const n of notes) { if (n.notebook) b.set(n.notebook, (b.get(n.notebook) ?? 0) + 1); for (const x of n.tags) t.set(x, (t.get(x) ?? 0) + 1); }
  return { notebooks: [...b].sort((x, y) => byName(x[0], y[0])), tags: [...t].sort((x, y) => y[1] - x[1] || byName(x[0], y[0])) };
}

const short = (n: Note) => n.body.length < 90 && !n.body.includes('- [');
/** Altura aproximada, em linhas, para equilibrar as colunas sem medir a tela. */
const weigh = (n: Note, perLine: number) => {
  const k = short(n) ? 1.35 : 1;
  return 3.6 + (n.title ? Math.ceil((n.title.length * 1.5) / perLine) * 1.4 : 0) + (n.notebook || n.tags.length ? 1.6 : 0) + excerpt(n.body, 340).split('\n').reduce((a, l) => a + (l.trim() ? Math.ceil((l.length * k * k) / perLine) * k + 0.2 : 0.3), 0);
};

const Card = memo(function Card({ n, terms }: { n: Note; terms: string[] }) {
  const text = useMemo(() => excerpt(n.body, 340, terms), [n.body, terms]);
  return <a className={cx('nt-card', n.tone && `tone-${n.tone}`, short(n) && 'is-short')} href={`#notas/${n.id}`}>
    {(n.title || n.pinned) && <h2>{n.title || nameOf(n)}{n.pinned && <Pin size={17} role="img" aria-label="Fixada" />}</h2>}
    {text ? <Markdown text={text} compact /> : !n.title && <p className="nt-soft">Nota vazia</p>}
    {(n.notebook || n.tags.length > 0) && <footer>{n.notebook && <span><Notebook size={15} aria-hidden />{n.notebook}</span>}{n.tags.map((t) => <span key={t}>#{t}</span>)}</footer>}
  </a>;
});

/** Mural em alturas variadas: cada nota vai para a coluna mais curta, então as fixadas ocupam o topo. */
export function Wall({ notes, terms }: { notes: Note[]; terms: string[] }) {
  const ref = useRef<HTMLDivElement>(null); const [w, setW] = useState(0);
  useLayoutEffect(() => { const el = ref.current!; const f = () => setW(el.clientWidth); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect(); }, []);
  const cols = w < 300 ? 1 : Math.max(2, Math.min(5, Math.floor(w / 262)));
  const split = useMemo(() => {
    const out = Array.from({ length: cols }, () => ({ h: 0, l: [] as Note[] })); const per = Math.max(12, w / cols / 8.6);
    for (const n of notes) { const c = out.reduce((a, b) => (b.h < a.h - 0.5 ? b : a)); c.l.push(n); c.h += weigh(n, per); }
    return out;
  }, [notes, cols, w]);
  return <div ref={ref} className="nt-wall">{w > 0 && split.map((c, i) => <div key={i}>{c.l.map((n) => <Card key={n.id} n={n} terms={terms} />)}</div>)}</div>;
}

const Row = memo(function Row({ n, on }: { n: Note; on: boolean }) {
  const snip = useMemo(() => { const L = plainLines(n.body.slice(0, 400)); return (n.title.trim() ? L : L.slice(1)).map((l, i, a) => (i < a.length - 1 && !/[.,;:!?…]$/.test(l) ? l + ',' : l)).join(' ').slice(0, 120); }, [n]);
  return <a className={cx('nt-row', n.tone && `tone-${n.tone}`)} href={`#notas/${n.id}`} aria-current={on ? 'true' : undefined}>
    <b>{nameOf(n)}{n.pinned && <Pin size={15} role="img" aria-label="Fixada" />}</b>{snip && <span>{snip}</span>}<small>{editedLabel(n.updatedAt)}</small>
  </a>;
});
export const Rows = ({ notes, current }: { notes: Note[]; current: string }) => <div className="nt-rows">{notes.map((n) => <Row key={n.id} n={n} on={n.id === current} />)}</div>;
