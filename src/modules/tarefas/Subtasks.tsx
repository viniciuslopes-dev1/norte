import { useRef, useState, type PointerEvent } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import { uid } from '@/lib/store';
import type { Subtask } from '@/lib/types';
import { Check, cx, IconButton } from '@/ui';

export function Subtasks({ value, onChange, onToggle }: { value: Subtask[]; onChange: (s: Subtask[]) => void; onToggle: (id: string) => void }) {
  const [text, setText] = useState(''); const [drag, setDrag] = useState<{ id: string; ids: string[] }>();
  const list = useRef<HTMLUListElement>(null); const field = useRef<HTMLInputElement>(null);
  const add = (lines: string[]) => { const n = lines.map((l) => l.trim()).filter(Boolean); if (n.length) onChange([...value, ...n.map((t) => ({ id: uid(), text: t, done: false }))]); setText(''); };
  const cut = (id: string) => { onChange(value.filter((s) => s.id !== id)); field.current?.focus(); };

  // Durante o arraste só a ordem visual (CSS order) muda; a lista é gravada ao soltar.
  const grab = (e: PointerEvent, id: string) => {
    e.preventDefault(); let ids = value.map((s) => s.id); setDrag({ id, ids });
    const move = (ev: globalThis.PointerEvent) => {
      const others = ids.filter((x) => x !== id);
      const at = others.filter((x) => { const r = list.current!.querySelector(`[data-sub="${CSS.escape(x)}"]`)!.getBoundingClientRect(); return ev.clientY > r.top + r.height / 2; }).length;
      if (ids[at] !== id) { ids = [...others.slice(0, at), id, ...others.slice(at)]; setDrag({ id, ids }); }
    };
    const end = (ev: globalThis.PointerEvent) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); setDrag(undefined);
      if (ev.type === 'pointerup') onChange(ids.map((x) => value.find((s) => s.id === x)!));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
  const shift = (i: number, by: number) => {
    const j = i + by; if (j < 0 || j >= value.length) return;
    const n = [...value]; [n[i], n[j]] = [n[j], n[i]]; onChange(n);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-sub="${CSS.escape(value[i].id)}"] .tarefas-grip`)?.focus());
  };

  return <div className="tarefas-subs">
    <ul ref={list}>{value.map((s, i) => <li key={s.id} data-sub={s.id} style={drag && { order: drag.ids.indexOf(s.id) }} className={cx(s.done && 'is-done', drag?.id === s.id && 'is-drag')}>
      <Check checked={s.done} label={`Marcar ${s.text}`} onChange={() => onToggle(s.id)} />
      <input value={s.text} aria-label={`Subtarefa ${i + 1}`} onChange={(e) => onChange(value.map((x) => (x.id === s.id ? { ...x, text: e.target.value } : x)))}
        onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); field.current?.focus(); } if (e.key === 'Backspace' && !s.text) { e.preventDefault(); cut(s.id); } }} />
      <IconButton icon={X} small label={`Tirar ${s.text || 'subtarefa'}`} onClick={() => cut(s.id)} />
      <IconButton icon={GripVertical} small className="tarefas-grip" label={`Reordenar ${s.text}: arraste ou use as setas`} onPointerDown={(e) => grab(e, s.id)}
        onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); shift(i, e.key === 'ArrowUp' ? -1 : 1); } }} />
    </li>)}</ul>
    <div className="tarefas-subs-new"><Plus size={20} aria-hidden /><input ref={field} value={text} placeholder="Adicionar subtarefa" aria-label="Adicionar subtarefa" enterKeyHint="enter" onChange={(e) => setText(e.target.value)} onBlur={() => add([text])}
      onPaste={(e) => { const l = e.clipboardData.getData('text').split(/\r?\n/); if (l.length > 1) { e.preventDefault(); add([text + l[0], ...l.slice(1)]); } }}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add([text]); } }} /></div>
  </div>;
}
