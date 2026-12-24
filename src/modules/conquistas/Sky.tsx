/** O sol sobe do horizonte (nível atual) até o alto do arco (próximo nível). */
import { useLayoutEffect, useRef, useState } from 'react';
import { levelName, nf } from './sois';

export const Coin = ({ size = 18 }: { size?: number }) => <svg className="cq-coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="11" fill="var(--sun)" /><path d="M6 15.5a6 6 0 0 1 12 0M4.5 15.5h15" fill="none" stroke="var(--on-sun)" strokeWidth="2" strokeLinecap="round" /></svg>;

export function Sky({ progress, next }: { progress: number; next: { n: number; at: number } }) {
  const ref = useRef<HTMLDivElement>(null); const [{ w, h }, set] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => { const el = ref.current!; const read = () => set({ w: el.clientWidth, h: el.clientHeight }); const ro = new ResizeObserver(read); ro.observe(el); read(); return () => ro.disconnect(); }, []);
  const wide = w >= 700; const x0 = wide ? 72 : 40; const x1 = w - (wide ? 72 : 36); const top = wide ? 56 : 84; const rx = x1 - x0, ry = h - top; const R = wide ? 40 : 28;
  const at = (t: number) => { const a = (t * Math.PI) / 2; return { x: x0 + rx * (1 - Math.cos(a)), y: h - ry * Math.sin(a) }; };
  const arc = (t: number) => { const p = at(t); return `M${x0} ${h}A${rx} ${ry} 0 0 1 ${p.x} ${p.y}`; };
  const sun = at(progress);
  return <div className="cq-stage" ref={ref}>
    {w > 0 && <><svg width={w} height={h} aria-hidden>
      <path d={arc(1)} className="cq-arc" /><circle cx={x1} cy={top} r="9" className="cq-goal" />
      {progress > 0 && <path d={arc(progress)} className="cq-arc-past" />}
      <circle cx={sun.x} cy={sun.y} r={R + 9} className="cq-halo" /><circle cx={sun.x} cy={sun.y} r={R} fill="var(--sun)" />
    </svg>
    {progress < .8 && <p className="cq-next" style={{ right: w - x1 - 9, top: top + 18 }}><b>{levelName(next.n)}</b><span className="num">{nf(next.at)} sóis</span></p>}</>}
  </div>;
}
