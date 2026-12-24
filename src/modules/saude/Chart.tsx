import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cap, fmt, WEEKDAYS, parse } from '@/lib/dates';
import type { Day, Tone } from '@/lib/types';

export interface Point { day: Day; value?: number; /** média móvel */ trend?: number }
interface Props { title: string; summary: string; tone: Tone; points: Point[]; kind: 'bars' | 'line'; format: (n: number) => string; ticks: number[]; goal?: number }
const H = 168, TOP = 14, BOTTOM = 24, LEFT = 46;

export function Chart({ title, summary, tone, points, kind, format, ticks, goal }: Props) {
  const box = useRef<HTMLDivElement>(null); const [w, setW] = useState(0); const [at, setAt] = useState<number | null>(null); const id = useId();
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(box.current!); return () => o.disconnect(); }, []);
  const lo = ticks[0], hi = ticks[ticks.length - 1]; const n = points.length; const band = (w - LEFT) / n;
  const x = (i: number) => LEFT + band * (i + 0.5); const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM);
  const bw = Math.min(24, Math.max(3, band - (n > 10 ? 2 : 10))); const every = n <= 7 ? 1 : w < 420 ? 7 : 5;
  const has = points.some((p) => p.value != null);
  const move = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - LEFT) / band)))); };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: Math.max(0, (at ?? n) - 1), ArrowRight: Math.min(n - 1, (at ?? n - 2) + 1), Home: 0, End: n - 1 }[e.key];
    if (to != null) { e.preventDefault(); setAt(to); } else if (e.key === 'Escape') setAt(null);
  };
  const p = at != null ? points[at] : undefined;
  const trend = points.flatMap((q, i) => (q.trend != null ? [`${x(i)},${y(q.trend)}`] : []));
  const text = (q: Point) => (q.value == null ? 'Sem registro' : format(q.value));
  return (
    <figure className={`sau-chart tone-${tone}`} aria-labelledby={id}>
      <figcaption><h3 id={id}>{title}</h3>{has && <p className="small muted">{summary}</p>}</figcaption>
      <div className="sau-plot" ref={box} style={{ height: has ? H : 64 }} role="group" tabIndex={has ? 0 : undefined} aria-label={`Gráfico de ${title.toLowerCase()}. ${summary}. Use as setas para ver cada dia.`}
        onKeyDown={key} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setAt(n - 1); }} onBlur={() => setAt(null)} onPointerDown={move} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {w > 0 && has && <svg width={w} height={H} aria-hidden>
          {ticks.map((t) => <g key={t}><line className="sau-grid" x1={LEFT} x2={w} y1={y(t)} y2={y(t)} /><text className="num" x={LEFT - 8} y={y(t) + 4} textAnchor="end">{format(t)}</text></g>)}
          {at != null && <rect className="sau-cursor" x={x(at) - band / 2} width={band} y={TOP} height={H - TOP - BOTTOM} />}
          {kind === 'bars' && points.map((q, i) => { if (!q.value) return null; const t = y(q.value), b = y(lo), r = Math.min(4, bw / 2, b - t); return <path key={q.day} className="sau-bar" d={`M${x(i) - bw / 2} ${b}V${t + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${b}z`} />; })}
          {goal != null && <line className="sau-ref" x1={LEFT} x2={w} y1={y(goal)} y2={y(goal)} />}
          {kind === 'line' && <><polyline className="sau-trend" points={trend.join(' ')} />{points.map((q, i) => q.value != null && <circle key={q.day} className="sau-pt" cx={x(i)} cy={y(q.value)} r={4} />)}</>}
          {points.map((q, i) => (n - 1 - i) % every === 0 && <text key={q.day} x={x(i)} y={H - 6} textAnchor={n > 7 && i === n - 1 ? 'end' : 'middle'} dx={n > 7 && i === n - 1 ? band / 2 : 0}>{n <= 7 ? WEEKDAYS[parse(q.day).getDay()] : fmt(q.day, 'd/M')}</text>)}
        </svg>}
        {!has && <p className="sau-nodata muted">Sem registros neste período</p>}
        {p && has && <div className="sau-tip" style={{ insetInlineStart: Math.max(70, Math.min(w - 70, x(at!))) }} role="status"><span>{cap(fmt(p.day, "EEEEEE, d 'de' MMM"))}</span><strong>{text(p)}</strong>{p.trend != null && <span>Média {format(p.trend)}</span>}</div>}
      </div>
      {goal != null && has && <p className="sau-key"><span><i className="k-ref" />Meta {format(goal)}</span></p>}
      {kind === 'line' && has && <p className="sau-key"><span><i className="k-pt" />Medição</span><span><i className="k-line" />Média de 7 dias</span></p>}
    </figure>
  );
}
