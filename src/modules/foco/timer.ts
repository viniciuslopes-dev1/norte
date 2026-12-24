/** Cronômetro do Foco. Guarda instantes, não segundos contados: recarregar ou dormir não atrasa nada. */
import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { toDay } from '@/lib/dates';
import { create, getDoc, getSettings, uid } from '@/lib/store';
import type { Day, Settings } from '@/lib/types';
import { ambience, chime, unlock, type Ambiente } from './audio';

export type Phase = 'foco' | 'pausa' | 'longa';
export interface Timer {
  phase: Phase; status: 'parado' | 'rodando' | 'pausado';
  /** primeiro início, último reinício e o que já tinha passado antes dele */
  startedAt: number; resumedAt: number; accMs: number;
  totalMs: number; free: boolean;
  /** focos completos no ciclo de quatro */
  round: number; day: Day; taskId?: string;
  /** aba que iniciou: só ela toca o som ambiente */
  tab?: string;
  last?: { phase: Phase; minutes: number };
}
export interface Prefs { free: boolean; chime: boolean; notify?: boolean; awake: boolean; ambiente: Ambiente; volume: number }

const MIN = 60_000;
export const ROUNDS = 4;
export const FREE_CAP = 180 * MIN;
export const longBreak = (breakMin: number) => Math.min(30, breakMin * 3);

/* ---------- Cálculo puro ---------- */
export const idle = (day: Day): Timer => ({ phase: 'foco', status: 'parado', startedAt: 0, resumedAt: 0, accMs: 0, totalMs: 0, free: false, round: 0, day });
export const elapsed = (t: Timer, now: number) => Math.min(t.totalMs, t.accMs + (t.status === 'rodando' ? Math.max(0, now - t.resumedAt) : 0));
export const isOver = (t: Timer, now: number) => t.status === 'rodando' && elapsed(t, now) >= t.totalMs;
export const phaseMinutes = (p: Phase, s: Pick<Settings, 'focusMin' | 'breakMin'>) => (p === 'foco' ? s.focusMin : p === 'pausa' ? s.breakMin : longBreak(s.breakMin));
export const begin = (t: Timer, now: number, minutes: number, free: boolean): Timer => {
  const f = free && t.phase === 'foco';
  return { ...t, status: 'rodando', startedAt: now, resumedAt: now, accMs: 0, free: f, totalMs: f ? FREE_CAP : minutes * MIN, last: undefined };
};
export const hold = (t: Timer, now: number): Timer => ({ ...t, status: 'pausado', accMs: elapsed(t, now) });
export const carryOn = (t: Timer, now: number): Timer => ({ ...t, status: 'rodando', resumedAt: now });
/** Depois do foco vem a pausa (longa a cada quatro); depois da pausa, foco. */
export function after(t: Timer, minutes: number): Timer {
  const round = t.phase === 'foco' ? t.round + (t.free ? 0 : 1) : t.phase === 'longa' ? 0 : t.round;
  const phase: Phase = t.phase !== 'foco' ? 'foco' : !t.free && round >= ROUNDS ? 'longa' : 'pausa';
  return { ...t, phase, status: 'parado', round, accMs: 0, last: { phase: t.phase, minutes } };
}
/** Texto e avanço (0 a 1) para a tela. No modo livre o sol dá uma volta por hora. */
export function reading(t: Timer, now: number, minutes: number, freeMode: boolean) {
  const idleNow = t.status === 'parado'; const free = idleNow ? freeMode && t.phase === 'foco' : t.free;
  const e = idleNow ? 0 : elapsed(t, now); const total = idleNow ? minutes * MIN : t.totalMs;
  const sec = free ? Math.floor(e / 1000) : Math.ceil((total - e) / 1000);
  return { text: `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`, progress: free ? (e % (60 * MIN)) / (60 * MIN) : total ? e / total : 0, free, leftMs: total - e };
}

/* ---------- Estado salvo, igual em todas as abas ---------- */
const KEY = 'norte:foco', PREFS = 'norte:foco-prefs';
const DEFAULT_PREFS: Prefs = { free: false, chime: true, awake: true, ambiente: 'nenhum', volume: .5 };
function read<T>(key: string): T | undefined { try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return undefined; } }
function write(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* vale só nesta aba */ } }
/** O ciclo recomeça a cada dia. */
const fresh = (t: Timer | undefined): Timer => { const d = toDay(new Date()); return !t ? idle(d) : t.status === 'parado' && t.day !== d ? { ...idle(d), taskId: t.taskId } : t; };
let timer = fresh(read<Timer>(KEY));
let prefs: Prefs = { ...DEFAULT_PREFS, ...read<Prefs>(PREFS) };
const subs = new Set<() => void>();
const emit = () => { arm(); playAmbience(); subs.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const pull = () => { timer = fresh(read<Timer>(KEY) ?? timer); };
const push = (t: Timer) => { timer = { ...t, day: toDay(new Date()) }; write(KEY, timer); emit(); };

export const useTimer = () => useSyncExternalStore(sub, () => timer);
export const usePrefs = () => useSyncExternalStore(sub, () => prefs);
export function setPrefs(p: Partial<Prefs>) { prefs = { ...prefs, ...p }; write(PREFS, prefs); emit(); }
/** Hora atual, renovada a cada quarto de segundo enquanto roda. */
export function useClock(running: boolean) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { if (!running) return; const i = setInterval(tick, 250); return () => clearInterval(i); }, [running]);
  return Date.now();
}

/* ---------- Ações ---------- */
let tabId = '';
function myTab() { if (!tabId) { try { tabId = sessionStorage.getItem(KEY) ?? uid(); sessionStorage.setItem(KEY, tabId); } catch { tabId = uid(); } } return tabId; }
export function startPause() {
  unlock(); pull(); const now = Date.now();
  if (timer.status === 'rodando') { if (!isOver(timer, now)) push(hold(timer, now)); return; }
  const s = getSettings();
  const t = timer.status === 'pausado' ? carryOn(timer, now) : begin(timer, now, phaseMinutes(timer.phase, s), prefs.free);
  if (t.phase === 'foco' && t.taskId && getDoc('tasks', t.taskId)?.status === 'done') t.taskId = undefined;
  push({ ...t, tab: myTab() });
}
export function setTask(taskId: string | undefined) { pull(); push({ ...timer, taskId }); }
/** Id previsível pelo início: duas abas gravando o mesmo foco dão um registro só. */
function record(t: Timer, minutes: number) {
  const id = `foco-${t.startedAt}`;
  if (!getDoc('focus', id)) create('focus', { id, day: toDay(new Date(t.startedAt)), startedAt: t.startedAt, minutes, ...(t.taskId && { taskId: t.taskId, label: getDoc('tasks', t.taskId)?.title }) });
  return id;
}
/** Encerra antes da hora. Devolve o registro criado, ou null se não chegou a um minuto. */
export function stop(): { id: string; minutes: number } | null {
  pull(); const t = timer; if (t.status === 'parado') return null;
  const minutes = Math.floor(elapsed(t, Date.now()) / MIN);
  if (t.phase !== 'foco') { push({ ...after(t, minutes), last: undefined }); return null; }
  const id = minutes ? record(t, minutes) : '';
  push(t.free && minutes ? after(t, minutes) : { ...t, status: 'parado', accMs: 0, last: undefined });
  return minutes ? { id, minutes } : null;
}
export function skipBreak() { pull(); if (timer.phase !== 'foco') push({ ...after(timer, 0), last: undefined }); }
export function resetCycle() { pull(); if (timer.status === 'parado') push({ ...idle(timer.day), taskId: timer.taskId }); }

function check() {
  const now = Date.now();
  if (timer.status === 'parado') { if (timer.day !== toDay(new Date())) { pull(); emit(); } return; }
  if (!isOver(timer, now)) return;
  pull(); if (!isOver(timer, now)) return emit();
  const t = timer; const late = t.accMs + now - t.resumedAt - t.totalMs;
  // a aba que iniciou tem dois segundos de preferência para o aviso não sair em dobro
  if (t.tab !== myTab() && late < 2000) return;
  const minutes = Math.round(t.totalMs / MIN);
  if (t.phase === 'foco') record(t, minutes);
  push(after(t, minutes));
  if (late < 10 * MIN) announce(t, minutes);
}
function announce(t: Timer, minutes: number) {
  if (prefs.chime) chime(t.phase === 'foco');
  try { navigator.vibrate?.([180, 90, 180]); } catch { /* sem gesto ainda */ }
  if (canNotify()) void notify(t.phase === 'foco' ? 'Foco concluído' : 'Pausa terminada', t.phase === 'foco' ? `${minutes} minutos registrados. Hora de uma pausa.` : 'Quando quiser, comece o próximo foco.');
}
export const canNotify = () => 'Notification' in window && Notification.permission === 'granted' && (prefs.notify ?? getSettings().notifications);
async function notify(title: string, body: string) {
  const o = { body, tag: 'norte-foco', data: { route: 'foco' }, icon: './icon-192.png' };
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg?.active) await reg.showNotification(title, o); else new Notification(title, o); } catch { /* aparelho não deixa */ }
}

/* ---------- Relógio de fundo ---------- */
let worker: Worker | null = null;
/** Num worker o despertador não sofre o atraso que o navegador impõe a abas em segundo plano. */
function arm() { worker?.postMessage(timer.status === 'rodando' ? Math.max(0, timer.totalMs - elapsed(timer, Date.now())) : -1); }
let preview = 0;
function playAmbience() {
  const on = (timer.status === 'rodando' && timer.phase === 'foco' && timer.tab === tabId) || Date.now() < preview;
  ambience(on ? prefs.ambiente : 'nenhum', prefs.volume);
}
/** Troca o som ambiente e, com o relógio parado, deixa ouvir uma amostra. */
export function pickAmbience(ambiente: Ambiente) { unlock(); preview = Date.now() + 6000; setTimeout(playAmbience, 6050); setPrefs({ ambiente }); }

export function runTimer(): () => void {
  myTab(); pull();
  try {
    const url = URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearTimeout(t);if(e.data>=0)t=setTimeout(()=>postMessage(0),e.data+20)}'], { type: 'text/javascript' }));
    worker = new Worker(url); URL.revokeObjectURL(url); worker.onmessage = check;
  } catch { worker = null; }
  const i = setInterval(check, 1000);
  const storage = (e: StorageEvent) => { if (e.key === KEY) pull(); else if (e.key === PREFS) prefs = { ...DEFAULT_PREFS, ...read<Prefs>(PREFS) }; else return; emit(); };
  // após recarregar, o navegador só libera áudio no primeiro toque
  const wake = () => { if (timer.status === 'rodando' && timer.tab === tabId) unlock(); };
  addEventListener('storage', storage); document.addEventListener('visibilitychange', check);
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  emit(); check();
  return () => { clearInterval(i); worker?.terminate(); worker = null; ambience('nenhum', 0); removeEventListener('storage', storage); document.removeEventListener('visibilitychange', check); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
}
