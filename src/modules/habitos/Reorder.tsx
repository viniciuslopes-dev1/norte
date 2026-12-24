import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { Button, cx, IconButton, Sheet } from '@/ui';
import { update } from '@/lib/store';
import type { Habit } from '@/lib/types';

/** Arrastar pela alça, setas do teclado ou botões. Só grava ao salvar. */
export function Reorder({ habits, onClose }: { habits: Habit[]; onClose: () => void }) {
  const [list, setList] = useState(habits); const [held, setHeld] = useState<string>(); const ref = useRef<HTMLUListElement>(null);
  const move = (id: string, to: number) => setList((l) => { const from = l.findIndex((h) => h.id === id); if (to < 0 || to >= l.length || to === from) return l; const n = [...l]; n.splice(to, 0, ...n.splice(from, 1)); return n; });
  // a lista segura o ponteiro: a linha muda de lugar no DOM e perderia a captura
  const drag = (e: PointerEvent) => {
    if (!held) return; const box = ref.current!.getBoundingClientRect();
    move(held, Math.max(0, Math.min(list.length - 1, Math.floor((e.clientY - box.top) / (box.height / list.length)))));
  };
  const key = (e: KeyboardEvent, id: string, i: number) => { const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (by) { e.preventDefault(); move(id, i + by); } };
  const save = () => { list.forEach((h, i) => { if (h.order !== i + 1) update('habits', h.id, { order: i + 1 }); }); onClose(); };
  return <Sheet open onClose={onClose} title="Ordem dos hábitos" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save}>Salvar ordem</Button></>}>
    <ul ref={ref} className="hab-order" onPointerMove={drag} onLostPointerCapture={() => setHeld(undefined)}>{list.map((h, i) => <li key={h.id} className={cx(`tone-${h.tone}`, held === h.id && 'is-held')}>
      <button type="button" className="hab-grip" aria-label={`Mover ${h.name}, posição ${i + 1} de ${list.length}. Use as setas do teclado.`} onKeyDown={(e) => key(e, h.id, i)} onPointerDown={(e) => { ref.current!.setPointerCapture(e.pointerId); setHeld(h.id); }}><GripVertical size={20} aria-hidden /></button>
      <span aria-hidden>{h.emoji}</span><span className="grow trunc">{h.name}</span>
      <IconButton small icon={ArrowUp} label={`Subir ${h.name}`} disabled={i === 0} onClick={() => move(h.id, i - 1)} /><IconButton small icon={ArrowDown} label={`Descer ${h.name}`} disabled={i === list.length - 1} onClick={() => move(h.id, i + 1)} />
    </li>)}</ul>
  </Sheet>;
}
