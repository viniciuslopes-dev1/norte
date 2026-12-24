import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

export function moved<T>(list: T[], from: number, to: number): T[] {
  const out = list.slice(); out.splice(to, 0, ...out.splice(from, 1)); return out;
}
/** Arrastar pela alça (dedo ou mouse) ou mover com as setas do teclado. */
export function useReorder(count: number, onMove: (from: number, to: number) => void) {
  const ref = useRef<HTMLUListElement>(null); const rects = useRef<DOMRect[]>([]); const y0 = useRef(0);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null);
  const grip = (i: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); y0.current = e.clientY;
      rects.current = [...ref.current!.children].slice(0, count).map((c) => c.getBoundingClientRect()); setDrag({ from: i, to: i, dy: 0 });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!drag) return; const dy = e.clientY - y0.current; const me = rects.current[drag.from]; const mid = me.top + me.height / 2 + dy;
      const to = rects.current.filter((r, k) => k !== drag.from && r.top + r.height / 2 < mid).length; setDrag({ ...drag, dy, to });
    },
    onPointerUp: () => { if (drag && drag.to !== drag.from) onMove(drag.from, drag.to); setDrag(null); },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e: KeyboardEvent) => {
      const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (to < 0 || to >= count) return;
      e.preventDefault(); onMove(i, to);
    },
  });
  const row = (i: number) => {
    if (!drag) return {}; const h = rects.current[drag.from].height;
    const shift = i > drag.from && i <= drag.to ? -h : i < drag.from && i >= drag.to ? h : 0;
    return i === drag.from ? { 'data-drag': true, style: { transform: `translateY(${drag.dy}px)` } } : { style: { transform: `translateY(${shift}px)`, transition: 'transform .15s' } };
  };
  return { ref, grip, row };
}
