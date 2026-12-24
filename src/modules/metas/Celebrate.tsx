import { diffDays, plural, toDay } from '@/lib/dates';
import { go } from '@/lib/router';
import type { Goal } from '@/lib/types';
import { Button, cx, Sheet } from '@/ui';
import { amount, hasNumber } from './model';

const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
/** O sol nasce no topo da montanha. */
export function Celebrate({ goal: g, onClose }: { goal: Goal; onClose: () => void }) {
  const days = Math.max(1, diffDays(toDay(new Date(g.doneAt ?? Date.now())), toDay(new Date(g.createdAt))) + 1); const steps = g.milestones.filter((s) => s.done).length;
  const facts = [plural(days, 'dia de caminho', 'dias de caminho'), steps > 0 && plural(steps, 'etapa feita', 'etapas feitas'), hasNumber(g) && !!g.current && amount(g.current, g.unit)].filter(Boolean);
  return <Sheet open title="Meta concluída" onClose={onClose} footer={<><Button variant="ghost" onClick={() => go('metas/nova')}>Criar outra</Button><Button onClick={onClose}>Ver a meta</Button></>}>
    <div className={cx('mt-party', `tone-${g.tone}`)}>
      <svg viewBox="0 0 360 210" aria-hidden>
        <g className="mt-party-sun"><g transform="translate(180 92)">{RAYS.map((a, i) => <path key={a} className="mt-ray" style={{ animationDelay: `${0.7 + i * 0.03}s` }} transform={`rotate(${a})`} d="M0-52V-68" />)}<circle r="38" className="mt-disc" /></g></g>
        <path className="mt-party-far" d="M0 210V176L62 138 108 158 180 104 246 160 300 134 360 172V210Z" /><path className="mt-party-near" d="M0 210V196L90 170 180 130 262 176 360 188V210Z" />
      </svg>
      <div><h3>Você chegou ao topo</h3><p>{g.title}</p></div>
    </div>
    <ul className="mt-party-facts">{facts.map((f) => <li key={String(f)}>{f}</li>)}</ul>
    {g.why && <p className="muted">Você começou por isto: {g.why}</p>}
  </Sheet>;
}
