import { useEffect, useRef, useState } from 'react';
import { CloudRain, Pause, Play, SkipForward, SlidersHorizontal, Square, Target, VolumeX, Waves, Wind, type LucideIcon } from 'lucide-react';
import { toggleTask } from '@/lib/actions';
import { fmt, fmtMin } from '@/lib/dates';
import { go } from '@/lib/router';
import { getDoc, remove, setSettings, useDoc, useSettings } from '@/lib/store';
import { Check, cx, IconButton, toast } from '@/ui';
import type { Ambiente } from './audio';
import { History } from './History';
import { PHASE } from './MiniTimer';
import { Options } from './Options';
import { TaskPicker } from './TaskPicker';
import { phaseMinutes, pickAmbience, reading, resetCycle, ROUNDS, setPrefs, setTask, skipBreak, startPause, stop, useClock, usePrefs, useTimer } from './timer';
import './foco.css';

const PRESETS = [[25, 5], [50, 10], [15, 3]];
const SOUNDS: { id: Ambiente; label: string; icon: LucideIcon }[] = [{ id: 'nenhum', label: 'Sem som', icon: VolumeX }, { id: 'chuva', label: 'Chuva', icon: CloudRain }, { id: 'marrom', label: 'Ruído marrom', icon: Wind }, { id: 'mar', label: 'Mar', icon: Waves }];

function endNow() {
  const r = stop();
  toast(r ? `${fmtMin(r.minutes)} de foco ${r.minutes === 1 ? 'registrado' : 'registrados'}` : 'Encerrado antes de um minuto, nada foi registrado', r ? { label: 'Desfazer', run: () => remove('focus', r.id) } : undefined);
}
/** Mantém a tela acesa; o navegador solta a trava ao trocar de aba, então pede de novo na volta. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, off = false;
    const get = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { if (off) void l.release(); else lock = l; }).catch(() => {}); };
    get(); document.addEventListener('visibilitychange', get);
    return () => { off = true; document.removeEventListener('visibilitychange', get); void lock?.release(); };
  }, [on]);
}
/** Espaço inicia e pausa, sem atropelar quem navega pelo teclado de botão em botão. */
function useSpace() {
  useEffect(() => {
    let tabbing = false; const touch = () => { tabbing = false; };
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tabbing = true;
      const el = e.target as HTMLElement;
      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || el.closest('input,textarea,select,[contenteditable],dialog') || document.querySelector('dialog[open]')) return;
      if (tabbing && el.closest('button,a')) return;
      e.preventDefault(); if (!e.repeat) { el.closest('button')?.blur(); startPause(); }
    };
    addEventListener('keydown', k); addEventListener('pointerdown', touch); return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', touch); };
  }, []);
}

export default function View({ param }: { param?: string }) {
  const t = useTimer(); const [picking, setPicking] = useState(false); const [options, setOptions] = useState(false); const prefs = usePrefs();
  useSpace(); useAwake(prefs.awake && t.status === 'rodando');
  const busy = useRef(false); busy.current = t.status !== 'parado' && t.phase === 'foco' && t.taskId !== param;
  useEffect(() => {
    if (!param) return;
    const task = getDoc('tasks', param);
    if (!task) toast('Esta tarefa não existe mais');
    else if (busy.current) toast('Já há um foco em andamento', { label: 'Trocar tarefa', run: () => setTask(param) });
    else setTask(param);
    go('foco', true);
  }, [param]);
  return <div className={cx('foco', `is-${t.phase}`, t.status !== 'parado' && 'is-live')}>
    <Stage onPick={() => setPicking(true)} onOptions={() => setOptions(true)} />
    <History />
    {picking && <TaskPicker current={t.taskId} onPick={setTask} onClose={() => setPicking(false)} />}
    {options && <Options onClose={() => setOptions(false)} />}
  </div>;
}

function Stage({ onPick, onOptions }: { onPick: () => void; onOptions: () => void }) {
  const t = useTimer(); const s = useSettings(); const prefs = usePrefs(); const on = t.status === 'rodando', idle = t.status === 'parado', focus = t.phase === 'foco';
  const now = useClock(on); const r = reading(t, now, phaseMinutes(t.phase, s), prefs.free);
  const status = t.status === 'pausado' ? 'Pausado' : on ? (r.free ? `Começou às ${fmt(new Date(t.startedAt), 'HH:mm')}` : `Termina às ${fmt(new Date(now + r.leftMs), 'HH:mm')}`)
    : t.last ? (t.last.phase === 'foco' ? `${fmtMin(t.last.minutes)} de foco feitos. Agora, respire.` : 'Pausa terminada. Pronto para outro?') : focus ? (r.free ? 'Conta até você encerrar' : 'Pronto para começar') : 'Hora de descansar';
  const main = on ? 'Pausar' : t.status === 'pausado' ? 'Continuar' : focus ? 'Começar foco' : 'Começar pausa';
  return <section className="foco-stage" aria-label="Cronômetro">
    <header><h1>{PHASE[t.phase]}</h1><IconButton icon={SlidersHorizontal} label="Ajustes do foco" onClick={onOptions} /></header>
    <div className="foco-presets" role="group" aria-label="Duração" style={{ visibility: idle && focus ? undefined : 'hidden' }}>
      {PRESETS.map(([f, b]) => <button type="button" key={f} aria-label={`${f} minutos de foco e ${b} de pausa`} aria-pressed={!prefs.free && s.focusMin === f && s.breakMin === b} onClick={() => { setSettings({ focusMin: f, breakMin: b }); setPrefs({ free: false }); }}>{f}/{b}</button>)}
      <button type="button" aria-pressed={prefs.free} onClick={() => setPrefs({ free: true })}>Livre</button>
    </div>
    <div className="foco-sky">
      <Sun progress={r.progress} paused={t.status === 'pausado'} />
      <div className="foco-center">
        <div className={cx('foco-time', r.text.length > 5 && 'is-long')} role="timer" aria-label={`${r.text} ${r.free ? 'de foco' : 'restantes'}`}>{[...r.text].map((c, i) => <span key={i} aria-hidden className={c === ':' ? 'is-colon' : undefined}>{c}</span>)}</div>
        <p aria-live="polite">{status}</p>
      </div>
    </div>
    <TaskRow id={t.taskId} onPick={onPick} />
    <div className="foco-controls">
      <button type="button" className="foco-main" onClick={startPause}>{on ? <Pause size={22} aria-hidden /> : <Play size={22} aria-hidden />}{main}</button>
      {focus && !idle && <button type="button" className="foco-side" onClick={endNow}><Square size={18} aria-hidden />Encerrar</button>}
      {!focus && <button type="button" className="foco-side" onClick={skipBreak}><SkipForward size={18} aria-hidden />Pular pausa</button>}
    </div>
    <footer>
      <div className="foco-sounds" role="group" aria-label="Som ambiente">
        {SOUNDS.map((x) => <button type="button" key={x.id} title={x.label} aria-label={x.label} aria-pressed={prefs.ambiente === x.id} onClick={() => pickAmbience(x.id)}><x.icon size={20} aria-hidden /></button>)}
        <input type="range" min={0} max={1} step={.05} value={prefs.volume} style={{ visibility: prefs.ambiente === 'nenhum' ? 'hidden' : undefined }} aria-label="Volume do som ambiente" onChange={(e) => setPrefs({ volume: +e.target.value })} />
      </div>
      <button type="button" className="foco-round" disabled={!idle || (!t.round && focus)} onClick={resetCycle} title={idle && t.round ? 'Recomeçar o ciclo' : undefined} aria-label={`${t.round} de ${ROUNDS} focos neste ciclo${idle && t.round ? '. Recomeçar o ciclo' : ''}`}>{Array.from({ length: ROUNDS }, (_, i) => <i key={i} className={cx(i < t.round && 'is-done', i === t.round && focus && !idle && !t.free && 'is-now')} />)}</button>
      <p className="foco-hint">Espaço inicia e pausa</p>
    </footer>
  </section>;
}

function TaskRow({ id, onPick }: { id?: string; onPick: () => void }) {
  const task = useDoc('tasks', id); const { last } = useTimer(); const done = task?.status === 'done';
  if (!task) return <button type="button" className="foco-task is-empty" onClick={onPick}><Target size={20} aria-hidden />Escolher uma tarefa</button>;
  return <div className={cx('foco-task', done && 'is-done')}>
    <Check checked={done} label={`Concluir ${task.title}`} onChange={() => { toggleTask(task.id); if (!done) toast('Tarefa concluída', { label: 'Desfazer', run: () => toggleTask(task.id) }); }} />
    <button type="button" className="grow" onClick={onPick} aria-label={`Trocar tarefa: ${task.title}`}><span className="trunc">{task.title}</span>{last?.phase === 'foco' && !done && <small>Terminou? Marque como feita.</small>}</button>
  </div>;
}

function Sun({ progress, paused }: { progress: number; paused: boolean }) {
  const a = Math.PI * (1 - progress), R = 176, x = 200 + Math.cos(a) * R, y = 206 - Math.sin(a) * R; const arc = (ex: number, ey: number) => `M24 206A${R} ${R} 0 0 1 ${ex} ${ey}`;
  return <svg viewBox="0 0 400 224" className="foco-arc" aria-hidden>
    <path d={arc(376, 206)} className="foco-path" />{progress > 0 && <path d={arc(x, y)} className="foco-past" />}
    <g transform={`translate(${x} ${y})`}><circle r="25" className="foco-halo" /><circle r="18" className={cx('foco-sun', paused && 'is-paused')} /></g>
    <path d="M2 206H398" className="foco-ground" />
  </svg>;
}
