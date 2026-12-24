/** Janelas globais: editores e captura rápida abrem por cima de qualquer tela. */
import { lazy, Suspense, useSyncExternalStore } from 'react';
import type { CalEvent, Task } from '@/lib/types';
const EventEditor = lazy(() => import('@/modules/agenda/EventEditor'));
const TaskEditor = lazy(() => import('@/modules/tarefas/TaskEditor'));
const QuickPanel = lazy(() => import('@/modules/captura/QuickPanel'));

type Overlay = null
  | { type: 'event'; id?: string; defaults?: Partial<CalEvent>; /** dia da ocorrência aberta, em série */ day?: string }
  | { type: 'task'; id?: string; defaults?: Partial<Task> }
  | { type: 'quick'; mode: 'add' | 'search'; text?: string };
let cur: Overlay = null; const subs = new Set<() => void>();
const set = (o: Overlay) => { cur = o; subs.forEach((f) => f()); };
export const closeOverlay = () => set(null);
/** Editor de compromisso: { id } edita, { defaults } cria. */
export const openEvent = (o: { id?: string; defaults?: Partial<CalEvent>; day?: string } = {}) => set({ type: 'event', ...o });
export const openTask = (o: { id?: string; defaults?: Partial<Task> } = {}) => set({ type: 'task', ...o });
export const openQuick = (mode: 'add' | 'search' = 'add', text?: string) => set({ type: 'quick', mode, text });
export function OverlayHost() {
  const o = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => cur);
  if (!o) return null;
  return <Suspense fallback={null}>
    {o.type === 'event' && <EventEditor key={o.id ?? 'novo'} id={o.id} defaults={o.defaults} day={o.day} onClose={closeOverlay} />}
    {o.type === 'task' && <TaskEditor key={o.id ?? 'novo'} id={o.id} defaults={o.defaults} onClose={closeOverlay} />}
    {o.type === 'quick' && <QuickPanel key={o.mode} mode={o.mode} text={o.text} onClose={closeOverlay} />}
  </Suspense>;
}
