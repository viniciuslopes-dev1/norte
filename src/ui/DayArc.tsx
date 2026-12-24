/** Assinatura visual do Norte: o dia como o caminho do sol. A cor do céu muda com a hora. */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNow } from '@/lib/dates';
import type { DayItem } from '@/lib/dayItems';
import './dayarc.css';
export const skyAt = (h: number) => (h < 5 || h >= 19 ? 'noite' : h < 7 ? 'aurora' : h < 17 ? 'dia' : 'poente');
const FROM = 5, TO = 23;
const hour = (t: string) => +t.slice(0, 2) + +t.slice(3, 5) / 60;
export function DayArc({ items, onOpen, children }: { items: DayItem[]; onOpen: (i: DayItem) => void; children: ReactNode }) {
  const now = useNow(); const h = now.getHours() + now.getMinutes() / 60; const ref = useRef<HTMLDivElement>(null); const [w, setW] = useState(0);
  useLayoutEffect(() => { const el = ref.current!; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect(); }, []);
  const pad = w < 600 ? 30 : 64; const rx = Math.max(0, w / 2 - pad); const H = w < 600 ? 190 : 236; const ry = H - 52; const base = H - 8;
  const at = (x: number) => { const a = Math.PI * (1 - Math.max(0, Math.min(1, (x - FROM) / (TO - FROM)))); return { x: w / 2 + Math.cos(a) * rx, y: base - Math.sin(a) * ry }; };
  // itens com hora quase igual sobem um degrau para não se cobrirem
  const timed = items.filter((i) => i.time).slice(0, 14); let last = -9, level = 0;
  const dots = timed.map((i) => { const t = hour(i.time!); level = t - last < (w < 600 ? 1.1 : .55) ? level + 1 : Math.abs(t - h) < (w < 600 ? 1 : .5) ? 1 : 0; last = t; const p = at(t); return { i, x: p.x, y: p.y + (level % 2) * 26 }; });
  const sun = at(h); const night = skyAt(h) === 'noite'; const path = `M${w / 2 - rx} ${base}A${rx} ${ry} 0 0 1 ${w / 2 + rx} ${base}`;
  return <div className={`arc sky-${skyAt(h)}`} ref={ref}>
    {w > 0 && <div className="arc-stage" style={{ height: H }}>
      <svg width={w} height={H} aria-hidden>
        <path d={path} className="arc-line" />
        <path d={`M${w / 2 - rx} ${base}A${rx} ${ry} 0 0 1 ${sun.x} ${sun.y}`} className="arc-past" />
        {night ? <g transform={`translate(${sun.x} ${sun.y})`}><circle r="17" className="arc-halo" /><path d="M5 -12a13 13 0 1 0 7 17a10.5 10.5 0 0 1 -7 -17z" fill="#ffe9a8" /></g> : <g transform={`translate(${sun.x} ${sun.y})`}><circle r="22" className="arc-halo" /><circle r="15" fill="var(--sun)" /></g>}
      </svg>
      {dots.map(({ i, x, y }) => <button type="button" key={i.key} className={`arc-dot tone-${i.tone} ${i.done ? 'is-done' : ''}`} style={{ left: x, top: y }} onClick={() => onOpen(i)} aria-label={`${i.time}, ${i.title}`}><i /><span>{i.time} {i.title}</span></button>)}
      {['6', '12', '18'].map((t) => { const p = at(+t); return <small key={t} style={{ left: p.x, top: t === '12' ? p.y - 30 : p.y - 6, translate: t === '6' ? '-120% -100%' : t === '18' ? '35% -50%' : '-50% 0' }}>{t}h</small>; })}
      <div className="arc-center">{children}</div>
    </div>}
  </div>;
}
