import { Minus, Plus } from 'lucide-react';
import { Button, Check, IconButton, Ring, Sheet } from '@/ui';
import { cap, fmt } from '@/lib/dates';
import { setHabit } from '@/lib/actions';
import type { Day, Habit } from '@/lib/types';
import { bump, flip, valueText } from './data';

/** Marcar um hábito num dia: círculo para sim/não, menos/anel/mais para contagem. */
export function Mark({ habit: h, day, value, big }: { habit: Habit; day: Day; value: number; big?: boolean }) {
  if (h.target <= 1) return <Check checked={value >= 1} tone={h.tone} label={`${h.name}, ${value >= 1 ? 'feito' : 'marcar como feito'}`} onChange={() => flip(h, day)} />;
  return <div className={`hab-count tone-${h.tone}`} role="group" aria-label={h.name}>
    <IconButton icon={Minus} label={`Tirar um de ${h.name}`} disabled={value <= 0} onClick={() => bump(h, day, -1)} />
    <Ring value={value / h.target} size={big ? 120 : 48} stroke={big ? 10 : 5} tone={h.tone} label={`${h.name}, ${valueText(h, value)}`}><span className="hab-count-n num" aria-hidden>{value}{big && <small>de {h.target}</small>}</span></Ring>
    <IconButton icon={Plus} label={`Somar um em ${h.name}`} className="hab-plus" onClick={() => bump(h, day, 1)} />
  </div>;
}

/** Ajuste de um dia passado em hábito de contagem. */
export function DaySheet({ habit: h, day, value, onClose }: { habit: Habit; day: Day; value: number; onClose: () => void }) {
  return <Sheet open onClose={onClose} title={h.name} footer={<><Button variant="ghost" disabled={!value} onClick={() => setHabit(h.id, day, 0)}>Zerar</Button>{value < h.target ? <Button onClick={() => { setHabit(h.id, day, h.target); onClose(); }}>Completar a meta</Button> : <Button onClick={onClose}>Pronto</Button>}</>}>
    <p className="muted">{cap(fmt(day, "EEEE, d 'de' MMMM"))}</p>
    <div className="hab-day"><Mark habit={h} day={day} value={value} big /><p aria-live="polite">{valueText(h, value)}</p></div>
  </Sheet>;
}
