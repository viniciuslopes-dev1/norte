import { useState, type DragEvent, type ReactNode } from 'react';
import { cx } from '@/ui';

/** Área que recebe uma tarefa arrastada. `before` é a tarefa sob a qual ela não passa (null = fim da lista). */
export function DropZone({ onDrop, className, label, children }: { onDrop: (id: string, before: string | null) => void; className?: string; label: string; children: (before?: string | null) => ReactNode }) {
  const [before, setBefore] = useState<string | null>();
  const find = (e: DragEvent<HTMLElement>) => {
    for (const el of e.currentTarget.querySelectorAll<HTMLElement>('[data-task]')) { const r = el.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) return el.dataset.task!; }
    return null;
  };
  return <section aria-label={label} className={cx(className, before !== undefined && 'is-over')}
    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setBefore(find(e)); }}
    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setBefore(undefined); }}
    onDrop={(e) => { e.preventDefault(); setBefore(undefined); const id = e.dataTransfer.getData('text/plain'); if (id) onDrop(id, find(e)); }}>{children(before)}</section>;
}
