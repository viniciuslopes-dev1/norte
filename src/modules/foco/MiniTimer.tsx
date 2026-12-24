/** Pílula com o tempo correndo, visível em todas as telas menos a do Foco. Também mantém o relógio ligado. */
import { useEffect } from 'react';
import { Pause, Play } from 'lucide-react';
import { useRoute } from '@/lib/router';
import { useDoc, useSettings } from '@/lib/store';
import { phaseMinutes, reading, runTimer, startPause, useClock, useTimer, type Phase } from './timer';
import './mini.css';

export const PHASE: Record<Phase, string> = { foco: 'Foco', pausa: 'Pausa curta', longa: 'Pausa longa' };
export function MiniTimer() {
  const { module } = useRoute(); const { status } = useTimer();
  useEffect(() => runTimer(), []);
  return status === 'parado' || module === 'foco' ? null : <Pill />;
}
function Pill() {
  const t = useTimer(); const s = useSettings(); const task = useDoc('tasks', t.taskId); const on = t.status === 'rodando';
  const r = reading(t, useClock(on), phaseMinutes(t.phase, s), t.free); const name = t.phase === 'foco' && task ? task.title : PHASE[t.phase];
  return <div className={`foco-mini is-${t.phase}`} role="group" aria-label="Cronômetro de foco">
    <a href="#foco" aria-label={`Abrir o Foco: ${name}, ${on ? 'rodando' : 'pausado'}`}>
      <svg width="30" height="20" viewBox="0 0 30 20" aria-hidden><path d="M3 18a12 12 0 0 1 24 0" pathLength="1" /><path d="M3 18a12 12 0 0 1 24 0" pathLength="1" className="is-past" strokeDasharray={`${r.progress} 2`} /></svg>
      <strong className="num">{r.text}</strong><span className="trunc">{on ? name : 'Pausado'}</span>
    </a>
    <button type="button" onClick={startPause} aria-label={on ? 'Pausar' : 'Continuar'}>{on ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}</button>
  </div>;
}
