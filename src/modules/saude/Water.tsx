import { Undo2 } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { useSettings } from '@/lib/store';
import type { Day } from '@/lib/types';
import { Button, Field, Input, Segmented, Sheet } from '@/ui';
import { changeWater, lastStep, litros, num, undoWater } from './health';

const WAVE = 24;
/** Superfície ondulada da água; o número de pontos é fixo para o nível poder animar. */
function surface(level: number) {
  const amp = level <= 0 ? 0 : 5;
  const top = Array.from({ length: WAVE + 1 }, (_, i) => `${((i / WAVE) * 100).toFixed(2)}% calc(${(100 - level).toFixed(2)}% + ${(Math.sin((i / WAVE) * Math.PI * 4) * amp).toFixed(2)}px)`);
  return `polygon(${top.join(',')},100% 100%,0% 100%)`;
}

export function Water({ day, isToday, ml }: { day: Day; isToday: boolean; ml: number }) {
  const { waterGoalMl: goal } = useSettings();
  const [open, setOpen] = useState(false);
  const cap = Math.max(goal * 1.22, ml * 1.08);
  const level = (ml / cap) * 100; const goalAt = (goal / cap) * 100; const met = ml >= goal;
  const step = cap > 6000 ? 2000 : cap > 3200 ? 1000 : 500;
  const marks = Array.from({ length: Math.floor(cap / step) }, (_, i) => (i + 1) * step).filter((m) => Math.abs(m - goal) / cap > 0.055 && m / cap < 0.95);
  const status = met ? 'Meta alcançada' : ml ? `Faltam ${litros(goal - ml)} para a meta` : isToday ? 'Comece com um copo' : 'Sem água registrada';
  const last = lastStep(day);
  // a mesma camada é desenhada duas vezes: fora e dentro da água, com a tinta certa para cada fundo
  const layer = <>
    {marks.map((m) => <span key={m} className="sau-mark num" style={{ bottom: `${(m / cap) * 100}%` }}>{litros(m)}</span>)}
    <span className="sau-goal" style={{ bottom: `${goalAt}%` }}><b>Meta {litros(goal)}</b></span>
    <span className="sau-total"><strong>{litros(ml)}</strong><span>{status}</span></span>
  </>;
  return (
    <section className="sau-water tone-ceu" aria-label="Água">
      <div className="sau-jar" role="progressbar" aria-label="Água do dia" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(ml, goal)} aria-valuetext={`${litros(ml)} de ${litros(goal)}. ${status}`}>
        <span className="sau-sun" data-on={met} style={{ bottom: `${level}%` }} aria-hidden />
        <div className="sau-layer" aria-hidden>{layer}</div>
        <div className="sau-layer sau-fill" style={{ clipPath: surface(level) } as CSSProperties} aria-hidden>{layer}</div>
      </div>
      <div className="sau-pours">
        {[200, 300, 500].map((v) => <button type="button" key={v} className="sau-pour" aria-label={`Somar ${v} ml`} onClick={() => { navigator.vibrate?.(10); changeWater(day, v); }}><b>{v}</b> ml</button>)}
      </div>
      <div className="row sau-water-more">
        <Button variant="ghost" small onClick={() => setOpen(true)}>Outro valor</Button>
        <Button variant="ghost" small icon={Undo2} className="end" disabled={!last} onClick={() => undoWater(day)}>{last ? `Desfazer ${last > 0 ? '+' : '−'}${litros(Math.abs(last))}` : 'Desfazer'}</Button>
      </div>
      {open && <WaterSheet day={day} ml={ml} onClose={() => setOpen(false)} />}
    </section>
  );
}

function WaterSheet({ day, ml, onClose }: { day: Day; ml: number; onClose: () => void }) {
  const [mode, setMode] = useState<'somar' | 'total'>('somar'); const [text, setText] = useState(''); const [error, setError] = useState('');
  const save = () => {
    const v = Math.round(num(text));
    if (!(v >= (mode === 'somar' ? 1 : 0) && v <= 15000)) { setError('Digite um valor em ml, até 15000.'); return; }
    changeWater(day, mode === 'somar' ? v : v - ml); onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Água" onSubmit={save} footer={<Button type="submit">{mode === 'somar' ? 'Somar água' : 'Salvar total'}</Button>}>
      <Segmented label="O que registrar" value={mode} onChange={(m) => { setMode(m); setText(m === 'total' && ml ? String(ml) : ''); setError(''); }} options={[{ value: 'somar', label: 'Somar' }, { value: 'total', label: 'Corrigir o total' }]} />
      <Field label={mode === 'somar' ? 'Quanto você bebeu (ml)' : 'Total do dia (ml)'} error={error}><Input autoFocus inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === 'somar' ? '350' : '1500'} /></Field>
    </Sheet>
  );
}
