/** A escalada: o terreno ganha um patamar por etapa, o sol anda no chão conforme o progresso. */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cx } from '@/ui';
import type { Step } from './model';

const seedOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Altura (0..1) do terreno em cada ponto (0..1) do caminho; sempre sobe. */
function terrain(seed: number, stops: number[]) {
  const rand = (i: number) => Math.abs(Math.sin(seed * 0.013 + i * 47.3) * 9301.7) % 1;
  const w = stops.map((_, i) => 0.55 + rand(i) + i * 0.12); const sum = w.reduce((a, b) => a + b, 0);
  let acc = 0; const tops = w.map((v) => (acc += v / sum));
  return (t: number) => {
    let i = stops.findIndex((s) => t <= s); if (i < 0) i = stops.length - 1;
    const a = i ? stops[i - 1] : 0; const u = Math.max(0, Math.min(1, ((t - a) / (stops[i] - a) - 0.14) / 0.72));
    const lo = i ? tops[i - 1] : 0; return lo + (tops[i] - lo) * u * u * (3 - 2 * u);
  };
}
interface Props { seed: string; steps: Step[]; numeric?: boolean; progress: number; expected?: number; height?: number; big?: boolean; className?: string }
export function Trail({ seed, steps, numeric, progress, expected, height, big, className }: Props) {
  const ref = useRef<HTMLDivElement>(null); const [{ W, H }, setBox] = useState({ W: 0, H: 0 });
  useLayoutEffect(() => { const el = ref.current!; const f = () => setBox((b) => (b.W === el.clientWidth && b.H === el.clientHeight ? b : { W: el.clientWidth, H: el.clientHeight })); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, []);
  const n = steps.length; const mini = H < 80; const r = big ? 15 : mini ? 6 : 9;
  const g = useMemo(() => {
    if (!W) return;
    const stops = n ? Array.from({ length: n }, (_, i) => (i + 1) / n) : numeric ? [0.25, 0.5, 0.75, 1] : [1];
    const h = terrain(seedOf(seed), stops); const left = big ? 30 : 14; const right = big ? 46 : 26; const floor = H - (big ? 34 : 12); const top = big ? 58 : mini ? 24 : 32;
    const at = (t: number) => ({ x: left + t * (W - left - right), y: floor - h(t) * (floor - top) });
    const line = (to: number) => { const c = Math.max(2, Math.ceil(to * 140)); return Array.from({ length: c + 1 }, (_, i) => { const p = at((to * i) / c); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('L'); };
    return { stops, at, line, floor, end: at(1) };
  }, [W, H, n, numeric, seed, big, mini]);
  const p = Math.max(0, Math.min(1, progress)); const sun = g?.at(p); const exp = expected != null && expected > 0.04 && g && Math.abs(expected - p) > 0.06 ? g.at(expected) : undefined;
  return <div ref={ref} className={cx('mt-trail', big && 'is-big', className)} style={{ height }} aria-hidden>
    {g && sun && <svg width={W} height={H}>
      <path className="mt-ground" d={`M0 ${H}V${g.floor}L${g.line(1)}Q${W - 6} ${g.end.y} ${W} ${g.end.y + (H - g.end.y) * 0.22}V${H}Z`} />
      {p > 0 && <path className="mt-walked" d={`M0 ${H}V${g.floor}L${g.line(p)}V${H}Z`} />}
      <path className="mt-path" d={`M${g.line(1)}`} />
      {p > 0 && <path className="mt-path-done" d={`M${g.line(p)}`} />}
      {p < 1 && <path className="mt-star" transform={`translate(${g.end.x} ${g.end.y - (big ? 40 : mini ? 15 : 23)}) scale(${big ? 1 : mini ? 0.5 : 0.62})`} d="M0-13Q1.6-1.6 13 0 1.6 1.6 0 13-1.6 1.6-13 0-1.6-1.6 0-13Z" />}
      {exp && <g className="mt-expected"><path d={`M${exp.x} ${exp.y}V${exp.y - 30}`} /><path className="mt-flag" d={`M${exp.x} ${exp.y - 30}l12 4.5-12 4.5z`} /></g>}
      {g.stops.map((s, i) => { const c = g.at(s); return <g key={i} className={cx('mt-stop', n ? steps[i].done && 'is-done' : s <= p && 'is-done')}>
        <circle cx={c.x} cy={c.y} r={big ? 6 : mini ? 2.5 : 3.5} />{big && n > 0 && n <= 10 && <text x={c.x} y={c.y + 23} textAnchor="middle">{i + 1}</text>}</g>; })}
      <g className="mt-sun" style={{ transform: `translate(${sun.x}px, ${sun.y - r + 1}px)` }}><circle className="mt-halo" r={r * 1.25} /><circle className="mt-disc" r={r} /></g>
    </svg>}
  </div>;
}
