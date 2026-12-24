import { useState } from 'react';
import { Section, cx } from '@/ui';
import type { AreaScore } from './calc';

const R = 100; const pt = (a: number, r: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
export function LifeWheel({ areas }: { areas: AreaScore[] }) {
  const [on, setOn] = useState<string>(); const step = (Math.PI * 2) / areas.length; const cur = areas.find((a) => a.id === on);
  return <Section title="Roda da vida">
    <p className="muted small">Retrato dos últimos 28 dias: média do avanço das metas, dos hábitos ligados a elas e das semanas com atividade em cada área.</p>
    <svg className="rv-wheel" viewBox="-175 -128 350 256" role="img" aria-label="Roda da vida por área. Os valores estão na lista a seguir." onPointerLeave={() => setOn(undefined)}>
      {areas.map((a, i) => {
        const a0 = -Math.PI / 2 + i * step, a1 = a0 + step, mid = a0 + step / 2; const x = Math.cos(mid);
        const wedge = (r: number) => `M0 0L${pt(a0, r)}A${r} ${r} 0 0 1 ${pt(a1, r)}Z`;
        return <g key={a.id} className={cx(on === a.id && 'is-on', a.score === null && 'is-empty')} onPointerEnter={() => setOn(a.id)} onClick={() => setOn(a.id)}>
          <path className="rv-w-bg" d={wedge(R)} />{!!a.score && <path className="rv-w-fg" d={wedge(Math.max(6, a.score * R))} />}
          <text x={x * 112} y={Math.sin(mid) * 112 + 4} textAnchor={Math.abs(x) < .3 ? 'middle' : x > 0 ? 'start' : 'end'}>{a.label}</text>
        </g>;
      })}
      {[25, 50, 75].map((r) => <circle key={r} r={r} className="rv-w-ring" />)}
    </svg>
    <p className="rv-hint" aria-hidden>{cur ? `${cur.label}: ${cur.score === null ? 'sem dados' : `${Math.round(cur.score * 100)}%`}` : 'Cada anel vale 25%'}</p>
    <ul className="rv-areas">{areas.map((a) => <li key={a.id} className={cx(on === a.id && 'is-on')}><strong>{a.label}</strong><b className="num">{a.score === null ? '' : `${Math.round(a.score * 100)}%`}</b><span>{a.parts.length ? a.parts.join(', ') : 'Sem dados por enquanto'}</span></li>)}</ul>
  </Section>;
}
