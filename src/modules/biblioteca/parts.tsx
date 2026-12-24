import { useState, type ReactNode } from 'react';
import { plural, today } from '@/lib/dates';
import { update } from '@/lib/store';
import type { MediaItem } from '@/lib/types';
import { Bar, Button, Field, FieldGroup, Input, Sheet, Textarea, toast } from '@/ui';
import { Cover } from './Cover';
import { finish, typeOf } from './meta';

/** Nota de 1 a 5 em sóis. Tocar na nota atual apaga. */
export function Suns({ value = 0, onChange }: { value?: number; onChange: (n?: number) => void }) {
  return <div className="bib-suns">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`Nota ${n} de 5`} aria-pressed={value === n} className={n <= value ? 'is-on' : undefined} onClick={() => onChange(n === value ? undefined : n)}>
    <svg viewBox="0 0 32 32" aria-hidden><circle cx="16" cy="16" r="6.5" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M16 5.5V2.5" transform={`rotate(${i * 45} 16 16)`} />)}</svg>
  </button>)}</div>;
}

/** Número que só grava ao sair do campo ou no Enter. */
export function NumInput({ value, onCommit, label, className, placeholder }: { value?: number; onCommit: (n?: number) => void; label: string; className?: string; placeholder?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { if (draft !== null) { setDraft(null); const n = draft === '' ? undefined : Number(draft); if (n !== value) onCommit(n); } };
  return <Input inputMode="numeric" enterKeyHint="done" aria-label={label} className={className} placeholder={placeholder} value={draft ?? value ?? ''}
    onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 5))} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />;
}

/** Avanço rápido; `children` entra ao lado dos botões de somar. */
export function Progress({ item, onFinish, children }: { item: MediaItem; onFinish: () => void; children?: ReactNode }) {
  const t = typeOf(item.type); if (!t.unit) return <div className="bib-steps">{children}</div>;
  const cur = item.progress ?? 0; const { total } = item;
  const set = (n = 0) => {
    const v = total ? Math.min(n, total) : n; if (v !== cur) update('media', item.id, { progress: v });
    if (total && v >= total) onFinish();
  };
  return <div className="bib-prog">
    <div className="bib-prog-n num"><NumInput value={cur} onCommit={set} label={`${t.unit[1]} até agora em ${item.title}`} /><span>{total ? `de ${plural(total, ...t.unit)}` : t.unit[cur === 1 ? 0 : 1]}</span></div>
    {!!total && <Bar value={cur / total} tone={item.tone} label={`Progresso de ${item.title}`} />}
    <div className="bib-steps">{t.steps.map((s) => <button type="button" key={s} disabled={!!total && cur >= total} aria-label={`Somar ${plural(s, ...t.unit!)}`} onClick={() => set(cur + s)}>+{t.steps.length > 1 ? s : plural(s, ...t.unit!)}</button>)}{children}</div>
  </div>;
}

export function FinishSheet({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  const [rating, setRating] = useState(item.rating); const [day, setDay] = useState(item.finishedOn ?? today()); const [notes, setNotes] = useState(item.notes ?? '');
  const save = () => { finish(item, { rating, finishedOn: day > today() ? today() : day, notes: notes.trim() || undefined }); toast(`${item.title} foi para os terminados`); onClose(); };
  return <Sheet open onClose={onClose} title="Terminou. Como foi?" onSubmit={save} footer={<><Button variant="ghost" onClick={onClose}>Agora não</Button><Button type="submit">Guardar nos terminados</Button></>}>
    <div className="bib-finish"><Cover item={item} /><div className="stack"><p className="bib-finish-t">{item.title}</p><FieldGroup label="Sua nota"><Suns value={rating} onChange={setRating} /></FieldGroup></div></div>
    <Field label="Terminei em"><Input type="date" value={day} max={today()} onChange={(e) => setDay(e.target.value)} /></Field>
    <Field label="O que ficou"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Uma ideia, uma cena, uma frase" /></Field>
  </Sheet>;
}
