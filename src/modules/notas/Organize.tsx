import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { fold } from '@/lib/dates';
import { useCollection } from '@/lib/store';
import type { Note } from '@/lib/types';
import { Button, Chip, FieldGroup, Input, Sheet, TonePicker } from '@/ui';
import { addTag } from './notes';
import { facets } from './Wall';

/** Cor, caderno e etiquetas. Cada escolha já vale na hora. */
export function Organize({ note, defaults, onChange, onClose }: { note?: Note; defaults: Partial<Note>; onChange: (p: Partial<Note>) => void; onClose: () => void }) {
  const all = useCollection('notes'); const { notebooks, tags: known } = useMemo(() => facets(all.filter((n) => !n.trashedAt)), [all]);
  const [book, setBook] = useState(''); const [tag, setTag] = useState('');
  const n = note ?? { tone: undefined, notebook: defaults.notebook, tags: defaults.tags ?? [] };
  const saveBook = () => { const b = book.trim().slice(0, 60); if (b) onChange({ notebook: notebooks.find(([x]) => fold(x) === fold(b))?.[0] ?? b }); setBook(''); };
  const saveTag = () => { const t = addTag(n.tags, known.find(([x]) => fold(x) === fold(tag.replace(/^#+/, '').trim()))?.[0] ?? tag); if (t !== n.tags) onChange({ tags: t }); setTag(''); };
  // um campo só por vez pode ter texto pendente de cada tipo; junta tudo numa gravação
  const done = () => { const p: Partial<Note> = {}; const b = book.trim().slice(0, 60); if (b) p.notebook = notebooks.find(([x]) => fold(x) === fold(b))?.[0] ?? b; const t = addTag(n.tags, tag); if (t !== n.tags) p.tags = t; if (Object.keys(p).length) onChange(p); onClose(); };
  const spare = known.filter(([t]) => !n.tags.includes(t)).slice(0, 12);
  const books = n.notebook && !notebooks.some(([b]) => b === n.notebook) ? [[n.notebook, 1] as [string, number], ...notebooks] : notebooks;
  return <Sheet open title="Organizar nota" onClose={done} footer={<Button onClick={done}>Pronto</Button>}>
    <FieldGroup label="Cor"><TonePicker value={n.tone} onChange={(tone) => onChange({ tone })} />{n.tone && <div><Button small variant="ghost" onClick={() => onChange({ tone: undefined })}>Tirar a cor</Button></div>}</FieldGroup>
    <FieldGroup label="Caderno">
      {!!books.length && <div className="row wrap">{books.map(([b]) => <Chip key={b} active={n.notebook === b} onClick={() => onChange({ notebook: n.notebook === b ? undefined : b })}>{b}</Chip>)}</div>}
      <div className="row"><Input value={book} aria-label="Criar caderno" placeholder="Criar caderno" enterKeyHint="done" onChange={(e) => setBook(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveBook(); } }} />{book.trim() && <Button variant="soft" onClick={saveBook}>Criar</Button>}</div>
    </FieldGroup>
    <FieldGroup label="Etiquetas">
      {!!n.tags.length && <div className="row wrap">{n.tags.map((t) => <Chip key={t} active aria-label={`Tirar etiqueta ${t}`} onClick={() => onChange({ tags: n.tags.filter((x) => x !== t) })}>{t}<X size={15} aria-hidden /></Chip>)}</div>}
      <div className="row"><Input value={tag} aria-label="Nova etiqueta" placeholder="Nova etiqueta" enterKeyHint="done" autoCapitalize="none" onChange={(e) => setTag(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); saveTag(); } }} />{tag.trim() && <Button variant="soft" onClick={saveTag}>Incluir</Button>}</div>
      {!!spare.length && <div className="row wrap">{spare.map(([t]) => <Chip key={t} onClick={() => onChange({ tags: addTag(n.tags, t) })}>{t}</Chip>)}</div>}
    </FieldGroup>
  </Sheet>;
}
