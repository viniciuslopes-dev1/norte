import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const mq = matchMedia('(min-width: 900px)');
const sub = (f: () => void) => { mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); };
export const useWide = () => useSyncExternalStore(sub, () => mq.matches);

/** Guarda preferência deste aparelho; sem armazenamento, vale só até fechar. */
export function useSaved<T>(key: string, initial: T, ok: (v: unknown) => boolean) {
  const [v, set] = useState<T>(() => { try { const x = JSON.parse(localStorage.getItem(key) ?? 'null'); return ok(x) ? x : initial; } catch { return initial; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* sem armazenamento */ } }, [key, v]);
  return [v, set] as const;
}

/** Deslize lateral. Com `follow`, o conteúdo acompanha o dedo. */
export function useSwipe(onSwipe: (dir: 1 | -1) => void, follow = false) {
  const ref = useRef<HTMLDivElement>(null); const cb = useRef(onSwipe);
  useEffect(() => { cb.current = onSwipe; });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let x = 0, y = 0, dx = 0, dy = 0, on = false;
    const move = (v: number) => { if (follow) el.style.translate = v ? `${v}px 0` : ''; };
    const start = (e: TouchEvent) => { on = e.touches.length === 1; x = e.touches[0].clientX; y = e.touches[0].clientY; dx = dy = 0; };
    const drag = (e: TouchEvent) => { if (!on) return; dx = e.touches[0].clientX - x; dy = e.touches[0].clientY - y; move(Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) ? dx * .6 : 0); };
    const end = () => { if (!on) return; on = false; move(0); if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) cb.current(dx < 0 ? 1 : -1); };
    const cancel = () => { on = false; move(0); };
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', drag, { passive: true });
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', cancel);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', drag); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', cancel); };
  }, [follow]);
  return ref;
}
