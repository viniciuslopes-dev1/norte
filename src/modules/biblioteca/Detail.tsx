import { useState } from 'react';
import { ArrowLeft, ExternalLink, Trash2 } from 'lucide-react';
import { fmt, plural, today, toDay } from '@/lib/dates';
import { go } from '@/lib/router';
import { remove, update, useDoc } from '@/lib/store';
import type { MediaItem } from '@/lib/types';
import { Button, Empty, Field, FieldGroup, IconButton, Input, Page, Segmented, Select, Textarea, TitleInput, toast, TonePicker } from '@/ui';
import { Cover } from './Cover';
import { safeUrl, setStatus, STATUS, typeOf, TYPES, type MediaType, type Status } from './meta';
import { FinishSheet, NumInput, Progress, Suns } from './parts';

export function Detail({ id }: { id: string }) {
  const m = useDoc('media', id);
  return m ? <Loaded key={id} m={m} /> : <Page><Empty title="Isto não está mais na estante" action={<Button onClick={() => go('biblioteca', true)}>Voltar para a estante</Button>}>Pode ter sido excluído aqui ou em outro aparelho.</Empty></Page>;
}

function Loaded({ m }: { m: MediaItem }) {
  const [finishing, setFinishing] = useState(false); const [title, setTitle] = useState<string | null>(null);
  const t = typeOf(m.type); const url = safeUrl(m.link); const set = (p: Partial<MediaItem>) => update('media', m.id, p);
  const status = (s: Status) => { if (s === m.status) return; if (s === 'terminei') setFinishing(true); else setStatus(m, s); };
  const del = () => { const undo = remove('media', m.id); go('biblioteca', true); toast(`${m.title} saiu da estante`, { label: 'Desfazer', run: undo }); };
  const setTotal = (n?: number) => set({ total: n || undefined, ...(n && (m.progress ?? 0) > n ? { progress: n } : {}) });
  return <Page className="bib">
    <header className="bib-bar"><Button variant="ghost" icon={ArrowLeft} onClick={() => go('biblioteca')}>Estante</Button><IconButton icon={Trash2} label="Excluir da estante" className="end" onClick={del} /></header>
    <div className="bib-detail">
      <div className={`bib-hero tone-${m.tone}`}><Cover item={m} /></div>
      <div className="bib-form">
        <div><TitleInput aria-label="Título" value={title ?? m.title} maxLength={140} onChange={(e) => { setTitle(e.target.value); if (e.target.value.trim()) set({ title: e.target.value.trim() }); }} onBlur={() => setTitle(null)} />
          <input className="bib-author" aria-label={t.by} placeholder={t.by} value={m.author ?? ''} onChange={(e) => set({ author: e.target.value })} /></div>
        <Segmented label="Situação" options={STATUS} value={m.status} onChange={status} />
        {m.status === 'andamento' && <div className={`bib-now tone-${m.tone}`}><Progress item={m} onFinish={() => setFinishing(true)}><Button variant="sun" onClick={() => setFinishing(true)}>Terminei</Button></Progress></div>}
        {m.status === 'larguei' && !!m.progress && t.unit && <p className="muted">Você parou depois de {plural(m.progress, ...t.unit)}{m.total ? `, de ${m.total}` : ''}.</p>}
        {m.status !== 'quero' && <FieldGroup label="Sua nota"><Suns value={m.rating} onChange={(rating) => set({ rating })} /></FieldGroup>}
        <Field label="Anotações"><Textarea rows={6} value={m.notes ?? ''} placeholder="Trechos, ideias, quem indicou" onChange={(e) => set({ notes: e.target.value })} /></Field>
        <div className="grid2">
          {m.status === 'terminei' && <Field label="Terminei em"><Input type="date" max={today()} value={m.finishedOn ?? ''} onChange={(e) => e.target.value && set({ finishedOn: e.target.value })} /></Field>}
          {t.unit && <Field label={`Total de ${t.unit[1]}`}><NumInput label={`Total de ${t.unit[1]}`} value={m.total} onCommit={setTotal} placeholder="Se souber" /></Field>}
          <Field label="Tipo"><Select value={m.type} onChange={(e) => set({ type: e.target.value as MediaType })}>{TYPES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</Select></Field>
        </div>
        <div className="bib-linkrow"><Field label="Link" error={m.link?.trim() && !url ? 'Este endereço não parece completo.' : undefined}><Input type="text" inputMode="url" autoCapitalize="none" placeholder="Onde ler, ver ou comprar" value={m.link ?? ''} onChange={(e) => set({ link: e.target.value })} /></Field>
          {url && <a className="btn btn-soft" href={url.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} aria-hidden />Abrir</a>}</div>
        <FieldGroup label="Cor da capa"><TonePicker value={m.tone} onChange={(tone) => set({ tone })} /></FieldGroup>
        <p className="small muted">Na estante desde {fmt(toDay(new Date(m.createdAt)), "d 'de' MMMM 'de' yyyy")}.</p>
      </div>
    </div>
    {finishing && <FinishSheet item={m} onClose={() => setFinishing(false)} />}
  </Page>;
}
